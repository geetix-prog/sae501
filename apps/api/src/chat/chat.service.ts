import { desc, eq } from "drizzle-orm";
import { db } from "../database/index.js";
import { messages, participations, users } from "../database/schema.js";

const messageFields = {
    id: messages.id,
    travelId: messages.travelId,
    content: messages.content,
    publishedAt: messages.publishedAt,
    userId: users.id,
    firstName: users.firstName,
    name: users.name,
    email: users.email,
};

export async function findMessages(travelId: number, limit = 200) {
    const rows = await db
        .select(messageFields)
        .from(messages)
        .innerJoin(participations, eq(participations.id, messages.participationId))
        .innerJoin(users, eq(users.id, participations.userId))
        .where(eq(messages.travelId, travelId))
        .orderBy(desc(messages.publishedAt), desc(messages.id))
        .limit(limit);
    return rows.reverse();
}

export async function createMessage(participationId: number, travelId: number, content: string) {
    const [created] = await db
        .insert(messages)
        .values({ participationId, travelId, content })
        .returning({ id: messages.id });

    const [message] = await db
        .select(messageFields)
        .from(messages)
        .innerJoin(participations, eq(participations.id, messages.participationId))
        .innerJoin(users, eq(users.id, participations.userId))
        .where(eq(messages.id, created.id));

    return message;
}
