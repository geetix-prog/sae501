import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, getTableColumns } from 'drizzle-orm';
import { db } from '../database/index.js';
import { sessions, users } from '../database/schema.js';

export const SESSION_COOKIE = 'session';
const DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 jours

export const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
};

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(userId: number) {
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + DURATION_MS);
    await db.insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
    return { token, expiresAt };
}

export async function getSessionUser(token: unknown) {
    if (typeof token !== 'string') return null;
    const { password, ...safeUserColumns } = getTableColumns(users);
    const [user] = await db
        .select(safeUserColumns)
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(and(
            eq(sessions.tokenHash, hashToken(token)),
            gt(sessions.expiresAt, new Date()),
        ));
    return user ?? null;
}

export async function deleteSession(token: unknown) {
    if (typeof token !== 'string') return;
    await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}