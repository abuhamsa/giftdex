import { defineConfig } from 'drizzle-kit';

// Only used to generate migrations (npm run db:generate). The app migrates itself on start.
export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	out: './drizzle',
	dialect: 'sqlite',
	dbCredentials: { url: process.env.DATABASE_PATH ?? './data/app.db' },
	verbose: true,
	strict: true
});
