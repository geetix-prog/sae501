import { integer, pgTable, serial, timestamp, varchar } from 'drizzle-orm/pg-core';

export const sessions = pgTable('sessions', {
    tokenHash: varchar('token_hash', { length: 64 }).primaryKey(),
    userId: integer('user_id')
        .notNull()
        .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

export const users = pgTable('users', {
    id: serial('id').primaryKey(),
    email: varchar('email', {length: 255}).notNull().unique(),
    password: varchar('password', {length: 255}),
    name: varchar('name', {length: 255}),
})