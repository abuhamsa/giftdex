import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { config } from '../config';
import { log } from '../log';
import * as schema from './schema';

export type DB = BetterSQLite3Database<typeof schema>;

let instance: { db: DB; sqlite: Database.Database } | undefined;

function migrationsFolder(): string {
	// Dev/test: ./drizzle in the repo. Container: /app/drizzle (copied next to build/).
	const candidates = [
		path.resolve('drizzle'),
		path.resolve(import.meta.dirname, '../../../../drizzle'), // src/lib/server/db
		path.resolve(import.meta.dirname, '../../../drizzle') // build/server/chunks
	];
	const found = candidates.find((p) => fs.existsSync(path.join(p, 'meta', '_journal.json')));
	if (!found) throw new Error('Migrations folder not found');
	return found;
}

function pendingMigrations(sqlite: Database.Database, folder: string): number {
	const journal = JSON.parse(
		fs.readFileSync(path.join(folder, 'meta', '_journal.json'), 'utf8')
	) as {
		entries: unknown[];
	};
	const table = sqlite
		.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='__drizzle_migrations'")
		.get();
	if (!table) return journal.entries.length;
	const row = sqlite.prepare('SELECT COUNT(*) AS n FROM __drizzle_migrations').get() as {
		n: number;
	};
	return journal.entries.length - row.n;
}

export function openDatabase(file: string): { db: DB; sqlite: Database.Database } {
	if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
	const existed = file !== ':memory:' && fs.existsSync(file) && fs.statSync(file).size > 0;
	const sqlite = new Database(file);
	sqlite.pragma('journal_mode = WAL');
	sqlite.pragma('foreign_keys = ON');
	sqlite.pragma('busy_timeout = 5000');
	sqlite.pragma('synchronous = NORMAL');

	const folder = migrationsFolder();
	const pending = pendingMigrations(sqlite, folder);
	if (pending > 0 && existed) {
		// Automatic backup before migrations.
		const dir = config().backupsDir;
		fs.mkdirSync(dir, { recursive: true });
		const target = path.join(
			dir,
			`pre-migrate-${new Date().toISOString().replace(/[:.]/g, '-')}.db`
		);
		sqlite.prepare('VACUUM INTO ?').run(target);
		log.info({ pending, target }, 'backup before migration');
	}
	const db = drizzle(sqlite, { schema });
	migrate(db, { migrationsFolder: folder });
	if (pending > 0) log.info({ pending }, 'migrations applied');
	return { db, sqlite };
}

function get() {
	instance ??= openDatabase(config().databasePath);
	return instance;
}

/** The app database (opened and migrated on first use). */
export const db: DB = new Proxy({} as DB, {
	get(_t, prop) {
		const target = get().db as unknown as Record<string | symbol, unknown>;
		const value = target[prop];
		return typeof value === 'function'
			? (value as (...a: unknown[]) => unknown).bind(get().db)
			: value;
	}
});

export function sqlite(): Database.Database {
	return get().sqlite;
}

/** Only for tests: start over with a fresh in-memory database. */
export function resetDatabaseForTests(): void {
	instance?.sqlite.close();
	instance = openDatabase(':memory:');
}

export { schema };
