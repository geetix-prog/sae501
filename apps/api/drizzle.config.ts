import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
    out: './drizzle',
    schema: './src/database/schema.ts',
    dialect: 'postgresql',
    schemaFilter: ['public'],
    extensionsFilters: ['postgis'],
    dbCredentials: {
        url: process.env.DATABASE_URL!,
    },
});
