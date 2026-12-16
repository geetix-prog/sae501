import {
    boolean,
    date,
    doublePrecision,
    integer,
    numeric,
    pgTable,
    serial,
    text,
    timestamp,
    unique,
    varchar,
} from 'drizzle-orm/pg-core';

const money = (name: string) => numeric(name, { precision: 10, scale: 2, mode: 'number' });

export const users = pgTable('users', {
    id: serial('id').primaryKey(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    password: varchar('password', { length: 255 }),
    name: varchar('name', { length: 255 }),
    firstName: varchar('first_name', { length: 255 }),
    travelPreferences: text('travel_preferences'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable('sessions', {
    tokenHash: varchar('token_hash', { length: 64 }).primaryKey(),
    userId: integer('user_id')
        .notNull()
        .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

export const travels = pgTable('travels', {
    id: serial('id').primaryKey(),
    title: varchar('title', { length: 255 }).notNull(),
    description: text('description'),
    startDate: date('start_date'),
    endDate: date('end_date'),
});

export const participations = pgTable(
    'participations',
    {
        id: serial('id').primaryKey(),
        userId: integer('user_id')
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        travelId: integer('travel_id')
            .notNull()
            .references(() => travels.id, { onDelete: 'cascade' }),
        role: varchar('role', { length: 50 }).notNull(),
        joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [unique().on(t.userId, t.travelId)],
);

export const invitations = pgTable('invitations', {
    id: serial('id').primaryKey(),
    senderParticipationId: integer('sender_participation_id')
        .notNull()
        .references(() => participations.id, { onDelete: 'cascade' }),
    travelId: integer('travel_id')
        .notNull()
        .references(() => travels.id, { onDelete: 'cascade' }),
    recipientEmail: varchar('recipient_email', { length: 255 }).notNull(),
    status: varchar('status', { length: 50 }).notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
});

export const messages = pgTable('messages', {
    id: serial('id').primaryKey(),
    participationId: integer('participation_id')
        .notNull()
        .references(() => participations.id, { onDelete: 'cascade' }),
    travelId: integer('travel_id')
        .notNull()
        .references(() => travels.id, { onDelete: 'cascade' }),
    content: text('content').notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true }).notNull().defaultNow(),
});

export const budgets = pgTable('budgets', {
    id: serial('id').primaryKey(),
    participationId: integer('participation_id')
        .notNull()
        .unique()
        .references(() => participations.id, { onDelete: 'cascade' }),
    maxAmount: money('max_amount'),
    currency: varchar('currency', { length: 3 }).notNull().default('EUR'),
});

export const budgetCategories = pgTable('budget_categories', {
    id: serial('id').primaryKey(),
    category: varchar('category', { length: 100 }).notNull(),
    subcategory: varchar('subcategory', { length: 100 }),
});

export const budgetItems = pgTable('budget_items', {
    id: serial('id').primaryKey(),
    budgetId: integer('budget_id')
        .notNull()
        .references(() => budgets.id, { onDelete: 'cascade' }),
    categoryId: integer('category_id')
        .notNull()
        .references(() => budgetCategories.id, { onDelete: 'restrict' }),
    label: varchar('label', { length: 255 }).notNull(),
    plannedAmount: money('planned_amount'),
    actualAmount: money('actual_amount'),
    status: varchar('status', { length: 50 }),
    address: text('address'),
    bookingReference: varchar('booking_reference', { length: 255 }),
    notes: text('notes'),
});

export const kittyTransactions = pgTable('kitty_transactions', {
    id: serial('id').primaryKey(),
    travelId: integer('travel_id')
        .notNull()
        .references(() => travels.id, { onDelete: 'cascade' }),
    participationId: integer('participation_id')
        .references(() => participations.id, { onDelete: 'set null' }),
    type: varchar('type', { length: 20 }).notNull(),
    amount: money('amount').notNull(),
    reason: varchar('reason', { length: 255 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const planners = pgTable('planners', {
    id: serial('id').primaryKey(),
    travelId: integer('travel_id')
        .notNull()
        .references(() => travels.id, { onDelete: 'cascade' }),
    participationId: integer('participation_id')
        .unique()
        .references(() => participations.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 255 }).notNull(),
    type: varchar('type', { length: 50 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const tasks = pgTable('tasks', {
    id: serial('id').primaryKey(),
    plannerId: integer('planner_id')
        .notNull()
        .references(() => planners.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 255 }).notNull(),
    description: text('description'),
    itemType: varchar('item_type', { length: 50 }),
    done: boolean('done').notNull().default(false),
    dueDate: date('due_date'),
});

export const destinations = pgTable('destinations', {
    id: serial('id').primaryKey(),
    name: varchar('name', { length: 255 }).notNull(),
    country: varchar('country', { length: 100 }).notNull(),
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
});

export const steps = pgTable('steps', {
    id: serial('id').primaryKey(),
    plannerId: integer('planner_id')
        .notNull()
        .references(() => planners.id, { onDelete: 'cascade' }),
    destinationId: integer('destination_id')
        .notNull()
        .references(() => destinations.id, { onDelete: 'restrict' }),
    arrivalDate: date('arrival_date'),
    departureDate: date('departure_date'),
    position: integer('position').notNull(),
});

export const transports = pgTable('transports', {
    id: serial('id').primaryKey(),
    departureStepId: integer('departure_step_id')
        .notNull()
        .references(() => steps.id, { onDelete: 'cascade' }),
    arrivalStepId: integer('arrival_step_id')
        .notNull()
        .references(() => steps.id, { onDelete: 'cascade' }),
    mode: varchar('mode', { length: 50 }).notNull(),
    departureAt: timestamp('departure_at', { withTimezone: true }),
    arrivalAt: timestamp('arrival_at', { withTimezone: true }),
    details: text('details'),
});

export const activities = pgTable('activities', {
    id: serial('id').primaryKey(),
    stepId: integer('step_id')
        .notNull()
        .references(() => steps.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 255 }).notNull(),
    category: varchar('category', { length: 100 }),
    description: text('description'),
    startAt: timestamp('start_at', { withTimezone: true }),
    endAt: timestamp('end_at', { withTimezone: true }),
    address: text('address'),
});
