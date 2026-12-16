import {
    BadRequestException,
    Body,
    ConflictException,
    Controller,
    Delete,
    Get,
    Inject,
    NotFoundException,
    Param,
    ParseIntPipe,
    Post,
    Req,
} from "@nestjs/common";
import type { Request } from "express";
import { and, asc, desc, eq, gt, isNull, or } from "drizzle-orm";
import { db } from "../database/index.js";
import { invitations, participations, travels, users } from "../database/schema.js";
import { requireParticipant, requireUser } from "../travel/access.js";
import { RealtimeGateway } from "../realtime/realtime.gateway.js";

const INVITATION_DAYS = 30;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const notExpired = () => or(isNull(invitations.expiresAt), gt(invitations.expiresAt, new Date()));

const participantFields = {
    userId: users.id,
    email: users.email,
    firstName: users.firstName,
    name: users.name,
    role: participations.role,
};

async function receivedInvitation(id: number) {
    const [invitation] = await db
        .select({
            id: invitations.id,
            travelId: travels.id,
            travelTitle: travels.title,
            startDate: travels.startDate,
            endDate: travels.endDate,
            senderFirstName: users.firstName,
            senderName: users.name,
            senderEmail: users.email,
            sentAt: invitations.sentAt,
        })
        .from(invitations)
        .innerJoin(travels, eq(travels.id, invitations.travelId))
        .innerJoin(participations, eq(participations.id, invitations.senderParticipationId))
        .innerJoin(users, eq(users.id, participations.userId))
        .where(eq(invitations.id, id));
    return invitation;
}

@Controller()
export class InvitationController {
    constructor(@Inject(RealtimeGateway) private readonly realtime: RealtimeGateway) {}

    @Get("travel/:travelId/participants")
    async participants(@Req() req: Request, @Param("travelId", ParseIntPipe) travelId: number) {
        await requireParticipant(req, travelId);

        const members = await db
            .select(participantFields)
            .from(participations)
            .innerJoin(users, eq(users.id, participations.userId))
            .where(eq(participations.travelId, travelId))
            .orderBy(asc(participations.joinedAt));

        const pending = await db
            .select({ id: invitations.id, email: invitations.recipientEmail, sentAt: invitations.sentAt })
            .from(invitations)
            .where(and(eq(invitations.travelId, travelId), eq(invitations.status, "pending"), notExpired()))
            .orderBy(desc(invitations.sentAt));

        return { members, pending };
    }

    @Post("travel/:travelId/invitations")
    async invite(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
        @Body() body: { email?: string },
    ) {
        const { user, participationId } = await requireParticipant(req, travelId);

        const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
        if (!EMAIL.test(email) || email.length > 255) throw new BadRequestException("Adresse email invalide");
        if (email === user.email) throw new BadRequestException("Vous participez déjà à ce voyage");

        const [recipient] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));

        if (recipient) {
            const [already] = await db
                .select({ id: participations.id })
                .from(participations)
                .where(and(eq(participations.travelId, travelId), eq(participations.userId, recipient.id)));
            if (already) throw new ConflictException("Cette personne participe déjà au voyage");
        }

        const [existing] = await db
            .select({ id: invitations.id })
            .from(invitations)
            .where(and(eq(invitations.travelId, travelId), eq(invitations.recipientEmail, email), eq(invitations.status, "pending"), notExpired()));
        if (existing) throw new ConflictException("Une invitation est déjà en attente pour cette adresse");

        const [created] = await db
            .insert(invitations)
            .values({
                senderParticipationId: participationId,
                travelId,
                recipientEmail: email,
                status: "pending",
                expiresAt: new Date(Date.now() + INVITATION_DAYS * 24 * 60 * 60 * 1000),
            })
            .returning({ id: invitations.id, email: invitations.recipientEmail, sentAt: invitations.sentAt });

        if (recipient) this.realtime.notifyUser(recipient.id, "invitation:new", await receivedInvitation(created.id));

        return created;
    }

    @Delete("travel/:travelId/invitations/:invitationId")
    async cancel(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
        @Param("invitationId", ParseIntPipe) invitationId: number,
    ) {
        await requireParticipant(req, travelId);

        const [invitation] = await db
            .update(invitations)
            .set({ status: "cancelled" })
            .where(and(eq(invitations.id, invitationId), eq(invitations.travelId, travelId), eq(invitations.status, "pending")))
            .returning({ id: invitations.id, email: invitations.recipientEmail });

        if (!invitation) throw new NotFoundException("Invitation introuvable");

        const [recipient] = await db.select({ id: users.id }).from(users).where(eq(users.email, invitation.email));
        if (recipient) this.realtime.notifyUser(recipient.id, "invitation:removed", { id: invitation.id });

        return { id: invitation.id };
    }

    @Get("invitations")
    async received(@Req() req: Request) {
        const user = await requireUser(req);

        const rows = await db
            .select({ id: invitations.id })
            .from(invitations)
            .where(and(eq(invitations.recipientEmail, user.email), eq(invitations.status, "pending"), notExpired()))
            .orderBy(desc(invitations.sentAt));

        return Promise.all(rows.map((row) => receivedInvitation(row.id)));
    }

    @Post("invitations/:invitationId/accept")
    async accept(@Req() req: Request, @Param("invitationId", ParseIntPipe) invitationId: number) {
        const user = await requireUser(req);

        const travelId = await db.transaction(async (tx) => {
            const [invitation] = await tx
                .select({ id: invitations.id, travelId: invitations.travelId })
                .from(invitations)
                .where(and(eq(invitations.id, invitationId), eq(invitations.recipientEmail, user.email), eq(invitations.status, "pending"), notExpired()));

            if (!invitation) throw new NotFoundException("Invitation introuvable ou expirée");

            await tx
                .insert(participations)
                .values({ userId: user.id, travelId: invitation.travelId, role: "member" })
                .onConflictDoNothing();

            await tx.update(invitations).set({ status: "accepted" }).where(eq(invitations.id, invitation.id));

            return invitation.travelId;
        });

        this.realtime.notifyTravel(travelId, "participants:changed", { travelId });

        return { travelId };
    }

    @Post("invitations/:invitationId/decline")
    async decline(@Req() req: Request, @Param("invitationId", ParseIntPipe) invitationId: number) {
        const user = await requireUser(req);

        const [invitation] = await db
            .update(invitations)
            .set({ status: "declined" })
            .where(and(eq(invitations.id, invitationId), eq(invitations.recipientEmail, user.email), eq(invitations.status, "pending")))
            .returning({ id: invitations.id, travelId: invitations.travelId });

        if (!invitation) throw new NotFoundException("Invitation introuvable");

        this.realtime.notifyTravel(invitation.travelId, "participants:changed", { travelId: invitation.travelId });

        return { id: invitation.id };
    }
}
