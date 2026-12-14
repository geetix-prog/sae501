import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

dotenv.config({
    path: fileURLToPath(new URL('../../.env', import.meta.url)),
});

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
    throw new Error('DATABASE_URL non défini');
}

const pool = new Pool({
    connectionString,
});

export const db = drizzle(connectionString!);