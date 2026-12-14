import { pgTable, serial, varchar } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
    id: serial('id').primaryKey(),
    email: varchar('email', {length: 255}),
    password: varchar('password', {length: 255}),
    name: varchar('name', {length: 255}),
})