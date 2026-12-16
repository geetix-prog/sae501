import {
    BadRequestException,
    Inject,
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
import { and, asc, desc, eq, inArray, isNull, max } from "drizzle-orm";
import { db } from "../database/index.js";
import { activities, budgetCategories, budgetItems, budgets, destinations, kittyTransactions, participations, planners, steps, transports, travels, users } from "../database/schema.js";
import { SESSION_COOKIE, getSessionUser } from "../auth/session.js";
import { requireParticipant } from "./access.js";
import { RealtimeGateway } from "../realtime/realtime.gateway.js";

const isDate = (value: unknown): value is string =>
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

type TravelBody = { title?: string; description?: string | null; startDate?: string | null; endDate?: string | null };

function parseTravelBody(body: TravelBody | undefined) {
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const description = typeof body?.description === "string" && body.description.trim() ? body.description.trim() : null;
    const startDate = body?.startDate || null;
    const endDate = body?.endDate || null;

    if (!title) throw new BadRequestException("Titre manquant");
    if (title.length > 255) throw new BadRequestException("Titre trop long (255 caractères max)");
    if ((startDate !== null && !isDate(startDate)) || (endDate !== null && !isDate(endDate))) {
        throw new BadRequestException("Dates invalides");
    }
    if (startDate && endDate && endDate < startDate) {
        throw new BadRequestException("La date de fin doit être après la date de début");
    }

    return { title, description, startDate, endDate };
}

const TRANSPORT_MODES = ["car", "train"] as const;
type TransportMode = (typeof TRANSPORT_MODES)[number];

const transportFields = {
    id: transports.id,
    fromId: transports.departureStepId,
    toId: transports.arrivalStepId,
    mode: transports.mode,
};

const BUDGET_STATUSES = ["planned", "booked", "paid"] as const;
type BudgetStatus = (typeof BUDGET_STATUSES)[number];
const DEFAULT_BUDGET_CATEGORIES = ["Transport", "Hébergement", "Restauration", "Activités", "Équipement", "Autre"];

const budgetItemFields = {
    id: budgetItems.id,
    label: budgetItems.label,
    category: budgetCategories.category,
    plannedAmount: budgetItems.plannedAmount,
    actualAmount: budgetItems.actualAmount,
    status: budgetItems.status,
};

const parseAmount = (value: unknown) => (typeof value === "number" ? Math.round(value * 100) / 100 : NaN);
const isValidAmount = (value: number) => Number.isFinite(value) && value > 0 && value < 100_000_000;

const KITTY_TYPES = ["income", "expense"] as const;
type KittyType = (typeof KITTY_TYPES)[number];

const kittyTransactionFields = {
    id: kittyTransactions.id,
    type: kittyTransactions.type,
    amount: kittyTransactions.amount,
    reason: kittyTransactions.reason,
    createdAt: kittyTransactions.createdAt,
    authorFirstName: users.firstName,
    authorName: users.name,
    authorEmail: users.email,
};

@Controller("travel")
export class TravelController {
    constructor(@Inject(RealtimeGateway) private readonly realtime: RealtimeGateway) {}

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

    @Post()
    async create(
        @Req() req: Request,
        @Body() body: TravelBody,
    ) {
        const user = await getSessionUser(req.cookies[SESSION_COOKIE]);
        if (!user) throw new UnauthorizedException("Non connecté");

        const { title, description, startDate, endDate } = parseTravelBody(body);

        return db.transaction(async (tx) => {
            const [travel] = await tx
                .insert(travels)
                .values({ title, description, startDate, endDate })
                .returning();

            const [participation] = await tx
                .insert(participations)
                .values({ userId: user.id, travelId: travel.id, role: "owner" })
                .returning({ role: participations.role, joinedAt: participations.joinedAt });

            await tx.insert(planners).values({ travelId: travel.id, title: "Itinéraire", type: "shared" });

            return { ...travel, ...participation };
        });
    }

    @Patch(":travelId")
    async update(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
        @Body() body: TravelBody,
    ) {
        const { user } = await requireParticipant(req, travelId);

        const values = parseTravelBody(body);

        const [updated] = await db
            .update(travels)
            .set(values)
            .where(eq(travels.id, travelId))
            .returning({
                id: travels.id,
                title: travels.title,
                description: travels.description,
                startDate: travels.startDate,
                endDate: travels.endDate,
            });

        if (!updated) throw new NotFoundException("Voyage introuvable");

        this.realtime.broadcastChange(travelId, "travel:updated", updated, user);
        return updated;
    }

    @Delete(":travelId")
    async remove(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
    ) {
        const { user, role } = await requireParticipant(req, travelId);
        if (role !== "owner") throw new ForbiddenException("Seul le créateur du voyage peut le supprimer");

        const members = await db
            .select({ userId: participations.userId })
            .from(participations)
            .where(eq(participations.travelId, travelId));

        const result = await db.transaction(async (tx) => {
            const travelSteps = await tx
                .select({ destinationId: steps.destinationId })
                .from(steps)
                .innerJoin(planners, eq(planners.id, steps.plannerId))
                .where(eq(planners.travelId, travelId));

            const [deleted] = await tx
                .delete(travels)
                .where(eq(travels.id, travelId))
                .returning({ id: travels.id });

            if (!deleted) throw new NotFoundException("Voyage introuvable");

            const destinationIds = [...new Set(travelSteps.map((step) => step.destinationId))];
            if (destinationIds.length > 0) {
                const stillUsed = await tx
                    .select({ destinationId: steps.destinationId })
                    .from(steps)
                    .where(inArray(steps.destinationId, destinationIds));
                const used = new Set(stillUsed.map((step) => step.destinationId));
                const orphans = destinationIds.filter((id) => !used.has(id));
                if (orphans.length > 0) await tx.delete(destinations).where(inArray(destinations.id, orphans));
            }

            return deleted;
        });

        this.realtime.broadcastChange(travelId, "travel:deleted", { id: travelId }, user);
        for (const member of members) {
            if (member.userId !== user.id) this.realtime.notifyUser(member.userId, "travels:changed", { travelId });
        }
        return result;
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
        const { user } = await requireParticipant(req, travelId);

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

        const point = await db.transaction(async (tx) => {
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

        this.realtime.broadcastChange(travelId, "point:added", point, user);
        return point;
    }

    @Delete(":travelId/points/:pointId")
    async removePoint(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
        @Param("pointId", ParseIntPipe) pointId: number,
    ) {
        const { user } = await requireParticipant(req, travelId);

        const removed = await db.transaction(async (tx) => {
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

        this.realtime.broadcastChange(travelId, "point:removed", removed, user);
        return removed;
    }

    @Patch(":travelId/points/:pointId")
    async updatePointDates(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
        @Param("pointId", ParseIntPipe) pointId: number,
        @Body() body: { arrivalDate?: string | null; departureDate?: string | null },
    ) {
        const { user } = await requireParticipant(req, travelId);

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

        this.realtime.broadcastChange(travelId, "point:updated", updated, user);
        return updated;
    }

    @Get(":travelId/transports")
    async findTransports(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
    ) {
        await requireParticipant(req, travelId);

        return db
            .select(transportFields)
            .from(transports)
            .innerJoin(steps, eq(steps.id, transports.arrivalStepId))
            .innerJoin(planners, eq(planners.id, steps.plannerId))
            .where(and(eq(planners.travelId, travelId), eq(planners.type, "shared")));
    }

    @Post(":travelId/transports")
    async setTransport(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
        @Body() body: { fromId?: number; toId?: number; mode?: string },
    ) {
        const { user } = await requireParticipant(req, travelId);

        const { fromId, toId, mode } = body ?? {};

        if (!Number.isInteger(fromId) || !Number.isInteger(toId) || fromId === toId) {
            throw new BadRequestException("Étapes invalides");
        }
        if (!TRANSPORT_MODES.includes(mode as TransportMode)) throw new BadRequestException("Mode de transport invalide");

        const found = await db
            .select({ id: steps.id })
            .from(steps)
            .innerJoin(planners, eq(planners.id, steps.plannerId))
            .where(and(inArray(steps.id, [fromId as number, toId as number]), eq(planners.travelId, travelId), eq(planners.type, "shared")));

        if (found.length !== 2) throw new NotFoundException("Étape introuvable");

        const transport = await db.transaction(async (tx) => {
            const [existing] = await tx
                .select({ id: transports.id })
                .from(transports)
                .where(and(eq(transports.departureStepId, fromId as number), eq(transports.arrivalStepId, toId as number)));

            if (existing) {
                const [updated] = await tx
                    .update(transports)
                    .set({ mode: mode as TransportMode })
                    .where(eq(transports.id, existing.id))
                    .returning(transportFields);
                return updated;
            }

            const [created] = await tx
                .insert(transports)
                .values({ departureStepId: fromId as number, arrivalStepId: toId as number, mode: mode as TransportMode })
                .returning(transportFields);
            return created;
        });

        this.realtime.broadcastChange(travelId, "transport:changed", transport, user);
        return transport;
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

    @Post(":travelId/points/:pointId/activities")
    async addActivity(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
        @Param("pointId", ParseIntPipe) pointId: number,
        @Body() body: { title?: string; category?: string | null; description?: string | null; startAt?: string | null; endAt?: string | null; address?: string | null },
    ) {
        const { user } = await requireParticipant(req, travelId);

        const optional = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

        const title = typeof body?.title === "string" ? body.title.trim() : "";
        const category = optional(body?.category);
        const description = optional(body?.description);
        const address = optional(body?.address);
        const startAt = body?.startAt ? new Date(body.startAt) : null;
        const endAt = body?.endAt ? new Date(body.endAt) : null;

        if (!title) throw new BadRequestException("Titre manquant");
        if (title.length > 255) throw new BadRequestException("Titre trop long (255 caractères max)");
        if (category && category.length > 100) throw new BadRequestException("Catégorie trop longue (100 caractères max)");
        if ((startAt && Number.isNaN(startAt.getTime())) || (endAt && Number.isNaN(endAt.getTime()))) {
            throw new BadRequestException("Horaires invalides");
        }
        if (endAt && !startAt) throw new BadRequestException("Une heure de fin nécessite une heure de début");
        if (startAt && endAt && endAt < startAt) throw new BadRequestException("La fin doit être après le début");

        const [step] = await db
            .select({ id: steps.id })
            .from(steps)
            .innerJoin(planners, eq(planners.id, steps.plannerId))
            .where(and(eq(steps.id, pointId), eq(planners.travelId, travelId), eq(planners.type, "shared")));

        if (!step) throw new NotFoundException("Point introuvable");

        const [created] = await db
            .insert(activities)
            .values({ stepId: step.id, title, category, description, startAt, endAt, address })
            .returning({
                id: activities.id,
                stepId: activities.stepId,
                title: activities.title,
                category: activities.category,
                description: activities.description,
                startAt: activities.startAt,
                endAt: activities.endAt,
                address: activities.address,
            });

        this.realtime.broadcastChange(travelId, "activity:added", created, user);
        return created;
    }

    @Delete(":travelId/activities/:activityId")
    async removeActivity(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
        @Param("activityId", ParseIntPipe) activityId: number,
    ) {
        const { user } = await requireParticipant(req, travelId);

        const [activity] = await db
            .select({ id: activities.id })
            .from(activities)
            .innerJoin(steps, eq(steps.id, activities.stepId))
            .innerJoin(planners, eq(planners.id, steps.plannerId))
            .where(and(eq(activities.id, activityId), eq(planners.travelId, travelId), eq(planners.type, "shared")));

        if (!activity) throw new NotFoundException("Activité introuvable");

        await db.delete(activities).where(eq(activities.id, activity.id));

        this.realtime.broadcastChange(travelId, "activity:removed", { id: activity.id }, user);
        return { id: activity.id };
    }

    @Get(":travelId/budget")
    async findBudget(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
    ) {
        const { participationId } = await requireParticipant(req, travelId);

        const [budget] = await db
            .select({ id: budgets.id, maxAmount: budgets.maxAmount, currency: budgets.currency })
            .from(budgets)
            .where(eq(budgets.participationId, participationId));

        const items = budget
            ? await db
                .select(budgetItemFields)
                .from(budgetItems)
                .innerJoin(budgetCategories, eq(budgetCategories.id, budgetItems.categoryId))
                .where(eq(budgetItems.budgetId, budget.id))
                .orderBy(asc(budgetItems.id))
            : [];

        const existing = await db.selectDistinct({ category: budgetCategories.category }).from(budgetCategories);
        const categories = [...new Set([...DEFAULT_BUDGET_CATEGORIES, ...existing.map((row) => row.category)])];

        return {
            maxAmount: budget?.maxAmount ?? null,
            currency: budget?.currency ?? "EUR",
            items,
            categories,
        };
    }

    @Patch(":travelId/budget")
    async updateBudget(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
        @Body() body: { maxAmount?: number | null },
    ) {
        const { participationId } = await requireParticipant(req, travelId);

        const maxAmount = body?.maxAmount === null ? null : parseAmount(body?.maxAmount);
        if (maxAmount !== null && !isValidAmount(maxAmount)) throw new BadRequestException("Montant invalide");

        const [budget] = await db
            .insert(budgets)
            .values({ participationId, maxAmount })
            .onConflictDoUpdate({ target: budgets.participationId, set: { maxAmount } })
            .returning({ maxAmount: budgets.maxAmount, currency: budgets.currency });

        return budget;
    }

    @Post(":travelId/budget/items")
    async addBudgetItem(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
        @Body() body: { label?: string; category?: string; amount?: number; status?: string },
    ) {
        const { participationId } = await requireParticipant(req, travelId);

        const label = typeof body?.label === "string" ? body.label.trim() : "";
        const category = typeof body?.category === "string" ? body.category.trim() : "";
        const amount = parseAmount(body?.amount);
        const status = body?.status;

        if (!label) throw new BadRequestException("Libellé manquant");
        if (label.length > 255) throw new BadRequestException("Libellé trop long (255 caractères max)");
        if (!category || category.length > 100) throw new BadRequestException("Catégorie invalide");
        if (!isValidAmount(amount)) throw new BadRequestException("Montant invalide");
        if (!BUDGET_STATUSES.includes(status as BudgetStatus)) throw new BadRequestException("Statut invalide");

        return db.transaction(async (tx) => {
            let [budget] = await tx
                .select({ id: budgets.id })
                .from(budgets)
                .where(eq(budgets.participationId, participationId));

            if (!budget) {
                [budget] = await tx.insert(budgets).values({ participationId }).returning({ id: budgets.id });
            }

            let [categoryRow] = await tx
                .select({ id: budgetCategories.id })
                .from(budgetCategories)
                .where(eq(budgetCategories.category, category))
                .orderBy(asc(budgetCategories.subcategory), asc(budgetCategories.id))
                .limit(1);

            if (!categoryRow) {
                if (!DEFAULT_BUDGET_CATEGORIES.includes(category)) throw new BadRequestException("Catégorie invalide");
                [categoryRow] = await tx.insert(budgetCategories).values({ category }).returning({ id: budgetCategories.id });
            }

            const [created] = await tx
                .insert(budgetItems)
                .values({
                    budgetId: budget.id,
                    categoryId: categoryRow.id,
                    label,
                    plannedAmount: amount,
                    actualAmount: status === "paid" ? amount : null,
                    status,
                })
                .returning({ id: budgetItems.id });

            const [item] = await tx
                .select(budgetItemFields)
                .from(budgetItems)
                .innerJoin(budgetCategories, eq(budgetCategories.id, budgetItems.categoryId))
                .where(eq(budgetItems.id, created.id));

            return item;
        });
    }

    @Delete(":travelId/budget/items/:itemId")
    async removeBudgetItem(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
        @Param("itemId", ParseIntPipe) itemId: number,
    ) {
        const { participationId } = await requireParticipant(req, travelId);

        const [item] = await db
            .select({ id: budgetItems.id })
            .from(budgetItems)
            .innerJoin(budgets, eq(budgets.id, budgetItems.budgetId))
            .where(and(eq(budgetItems.id, itemId), eq(budgets.participationId, participationId)));

        if (!item) throw new NotFoundException("Dépense introuvable");

        await db.delete(budgetItems).where(eq(budgetItems.id, item.id));

        return { id: item.id };
    }

    @Get(":travelId/kitty")
    async findKitty(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
    ) {
        await requireParticipant(req, travelId);

        const transactions = await db
            .select(kittyTransactionFields)
            .from(kittyTransactions)
            .leftJoin(participations, eq(participations.id, kittyTransactions.participationId))
            .leftJoin(users, eq(users.id, participations.userId))
            .where(eq(kittyTransactions.travelId, travelId))
            .orderBy(desc(kittyTransactions.createdAt), desc(kittyTransactions.id));

        const income = transactions.filter((t) => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
        const expense = transactions.filter((t) => t.type === "expense").reduce((sum, t) => sum + t.amount, 0);

        return {
            balance: Math.round((income - expense) * 100) / 100,
            income: Math.round(income * 100) / 100,
            expense: Math.round(expense * 100) / 100,
            transactions,
        };
    }

    @Post(":travelId/kitty")
    async addKittyTransaction(
        @Req() req: Request,
        @Param("travelId", ParseIntPipe) travelId: number,
        @Body() body: { type?: string; amount?: number; reason?: string },
    ) {
        const { user, participationId } = await requireParticipant(req, travelId);

        const type = body?.type;
        const amount = typeof body?.amount === "number" ? Math.round(body.amount * 100) / 100 : NaN;
        const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

        if (!KITTY_TYPES.includes(type as KittyType)) throw new BadRequestException("Type de mouvement invalide");
        if (!Number.isFinite(amount) || amount <= 0 || amount >= 100_000_000) {
            throw new BadRequestException("Montant invalide");
        }
        if (!reason) throw new BadRequestException("Motif manquant");
        if (reason.length > 255) throw new BadRequestException("Motif trop long (255 caractères max)");

        const [created] = await db
            .insert(kittyTransactions)
            .values({ travelId, participationId, type: type as KittyType, amount, reason })
            .returning({ id: kittyTransactions.id });

        const [transaction] = await db
            .select(kittyTransactionFields)
            .from(kittyTransactions)
            .leftJoin(participations, eq(participations.id, kittyTransactions.participationId))
            .leftJoin(users, eq(users.id, participations.userId))
            .where(eq(kittyTransactions.id, created.id));

        this.realtime.broadcastChange(travelId, "kitty:added", transaction, user);
        return transaction;
    }
}
