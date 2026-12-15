import {
    BadRequestException,
    Body,
    Controller,
    Delete,
    ForbiddenException,
    Get,
    NotFoundException,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Req,
    UnauthorizedException,
} from "@nestjs/common";
import type { Request } from "express";
import { and, asc, eq, isNull, max } from "drizzle-orm";
import { db } from "../database/index.js";
import { activities, destinations, participations, planners, steps, travels } from "../database/schema.js";
import { SESSION_COOKIE, getSessionUser } from "../auth/session.js";

const isDate = (value: unknown): value is string =>
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

async function requireParticipant(req: Request, travelId: number) {
    const user = await getSessionUser(req.cookies[SESSION_COOKIE]);
    if (!user) throw new UnauthorizedException("Non connecté");

    const [participation] = await db
        .select({ id: participations.id })
        .from(participations)
        .where(and(eq(participations.travelId, travelId), eq(participations.userId, user.id)));

    if (!participation) throw new ForbiddenException("Vous ne participez pas à ce voyage");

    return user;
}

@Controller("travel")
export class TravelController {
    @Get("user/:userId")
    async findByUser(
        @Req() req: Request,
        @Param("userId", ParseIntPipe) userId: number,
    ) {
        const user = await getSessionUser(req.cookies[SESSION_COOKIE]);
        if (!user) throw new UnauthorizedException("Non connecté");

        if (userId !== user.id) {
            throw new ForbiddenException("Vous ne pouvez pas avoir accès aux informations d'autres utilisateurs");
        }

        return db
            .select({
                id: travels.id,
                title: travels.title,
                description: travels.description,
                startDate: travels.startDate,
                endDate: travels.endDate,
                role: participations.role,
                joinedAt: participations.joinedAt,
            })
            .from(travels)
            .innerJoin(participations, eq(participations.travelId, travels.id))
            .where(eq(participations.userId, userId));
    }

    @Get(":travelId/points")
    async findPoints(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
    ) {
        await requireParticipant(req, travelId);

        return db
            .select({
                id: steps.id,
                name: destinations.name,
                country: destinations.country,
                latitude: destinations.latitude,
                longitude: destinations.longitude,
                position: steps.position,
                arrivalDate: steps.arrivalDate,
                departureDate: steps.departureDate,
            })
            .from(steps)
            .innerJoin(planners, eq(planners.id, steps.plannerId))
            .innerJoin(destinations, eq(destinations.id, steps.destinationId))
            .where(and(eq(planners.travelId, travelId), eq(planners.type, "shared")))
            .orderBy(steps.position);
    }

    @Post(":travelId/points")
    async addPoint(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
        @Body() body: { name?: string; country?: string; latitude?: number; longitude?: number },
    ) {
        await requireParticipant(req, travelId);

        const name = typeof body?.name === "string" ? body.name.trim() : "";
        const country = typeof body?.country === "string" ? body.country.trim() : "";
        const { latitude, longitude } = body ?? {};

        if (!name) throw new BadRequestException("Nom du point manquant");
        if (
            typeof latitude !== "number" || typeof longitude !== "number" ||
            latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180
        ) {
            throw new BadRequestException("Coordonnées invalides");
        }

        return db.transaction(async (tx) => {
            let [planner] = await tx
                .select({ id: planners.id })
                .from(planners)
                .where(and(eq(planners.travelId, travelId), eq(planners.type, "shared"), isNull(planners.participationId)));

            if (!planner) {
                [planner] = await tx
                    .insert(planners)
                    .values({ travelId, title: "Itinéraire", type: "shared" })
                    .returning({ id: planners.id });
            }

            const [{ last }] = await tx
                .select({ last: max(steps.position) })
                .from(steps)
                .where(eq(steps.plannerId, planner.id));

            const [destination] = await tx
                .insert(destinations)
                .values({ name, country, latitude, longitude })
                .returning();

            const [step] = await tx
                .insert(steps)
                .values({ plannerId: planner.id, destinationId: destination.id, position: (last ?? 0) + 1 })
                .returning();

            return {
                id: step.id,
                name: destination.name,
                country: destination.country,
                latitude: destination.latitude,
                longitude: destination.longitude,
                position: step.position,
                arrivalDate: step.arrivalDate,
                departureDate: step.departureDate,
            };
        });
    }

    @Delete(":travelId/points/:pointId")
    async removePoint(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
        @Param("pointId", ParseIntPipe) pointId: number,
    ) {
        await requireParticipant(req, travelId);

        return db.transaction(async (tx) => {
            const [step] = await tx
                .select({ id: steps.id, destinationId: steps.destinationId })
                .from(steps)
                .innerJoin(planners, eq(planners.id, steps.plannerId))
                .where(and(eq(steps.id, pointId), eq(planners.travelId, travelId), eq(planners.type, "shared")));

            if (!step) throw new NotFoundException("Point introuvable");

            await tx.delete(steps).where(eq(steps.id, step.id));

            const [stillUsed] = await tx
                .select({ id: steps.id })
                .from(steps)
                .where(eq(steps.destinationId, step.destinationId))
                .limit(1);

            if (!stillUsed) {
                await tx.delete(destinations).where(eq(destinations.id, step.destinationId));
            }

            return { id: step.id };
        });
    }

    @Patch(":travelId/points/:pointId")
    async updatePointDates(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
        @Param("pointId", ParseIntPipe) pointId: number,
        @Body() body: { arrivalDate?: string | null; departureDate?: string | null },
    ) {
        await requireParticipant(req, travelId);

        const arrivalDate = body?.arrivalDate ?? null;
        const departureDate = body?.departureDate ?? null;

        if ((arrivalDate !== null && !isDate(arrivalDate)) || (departureDate !== null && !isDate(departureDate))) {
            throw new BadRequestException("Dates invalides");
        }
        if (arrivalDate && departureDate && departureDate < arrivalDate) {
            throw new BadRequestException("La date de départ doit être après la date d'arrivée");
        }

        const [step] = await db
            .select({ id: steps.id })
            .from(steps)
            .innerJoin(planners, eq(planners.id, steps.plannerId))
            .where(and(eq(steps.id, pointId), eq(planners.travelId, travelId), eq(planners.type, "shared")));

        if (!step) throw new NotFoundException("Point introuvable");

        const [updated] = await db
            .update(steps)
            .set({ arrivalDate, departureDate })
            .where(eq(steps.id, step.id))
            .returning({ id: steps.id, arrivalDate: steps.arrivalDate, departureDate: steps.departureDate });

        return updated;
    }

    @Get(":travelId/activities")
    async findActivities(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
    ) {
        await requireParticipant(req, travelId);

        return db
            .select({
                id: activities.id,
                stepId: activities.stepId,
                title: activities.title,
                category: activities.category,
                description: activities.description,
                startAt: activities.startAt,
                endAt: activities.endAt,
                address: activities.address,
            })
            .from(activities)
            .innerJoin(steps, eq(steps.id, activities.stepId))
            .innerJoin(planners, eq(planners.id, steps.plannerId))
            .where(and(eq(planners.travelId, travelId), eq(planners.type, "shared")))
            .orderBy(asc(activities.startAt));
    }
}
