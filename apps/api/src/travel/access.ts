import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";
import { and, eq } from "drizzle-orm";
import { db } from "../database/index.js";
import { participations } from "../database/schema.js";
import { SESSION_COOKIE, getSessionUser } from "../auth/session.js";

export async function findParticipation(userId: number, travelId: number) {
    const [participation] = await db
        .select({ id: participations.id, role: participations.role })
        .from(participations)
        .where(and(eq(participations.travelId, travelId), eq(participations.userId, userId)));
    return participation ?? null;
}

export async function requireUser(req: Request) {
    const user = await getSessionUser(req.cookies[SESSION_COOKIE]);
    if (!user) throw new UnauthorizedException("Non connecté");
    return user;
}

export async function requireParticipant(req: Request, travelId: number) {
    const user = await requireUser(req);
    const participation = await findParticipation(user.id, travelId);
    if (!participation) throw new ForbiddenException("Vous ne participez pas à ce voyage");
    return { user, participationId: participation.id, role: participation.role };
}
