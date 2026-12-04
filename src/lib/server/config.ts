import path from 'node:path';
import { z } from 'zod';

const schema = z.object({
	ORIGIN: z.url().optional(),
	DATA_DIR: z.string().default('/data'),
	DATABASE_PATH: z.string().optional(),
	/** Headers set by Authentik forward auth (through SWAG). */
	AUTH_UID_HEADER: z.string().default('X-authentik-uid'),
	AUTH_USERNAME_HEADER: z.string().default('X-authentik-username'),
	AUTH_NAME_HEADER: z.string().default('X-authentik-name'),
	AUTH_EMAIL_HEADER: z.string().default('X-authentik-email'),
	/** Local development only: log in as this user without Authentik. */
	DEV_USER: z.string().optional(),
	APP_VERSION: z.string().default('dev'),
	NODE_ENV: z.string().default('development')
});

export interface Config {
	origin: string | undefined;
	dataDir: string;
	databasePath: string;
	imagesDir: string;
	backupsDir: string;
	headers: { uid: string; username: string; name: string; email: string };
	devUser: string | undefined;
	version: string;
	production: boolean;
}

let cached: Config | undefined;

export function config(): Config {
	if (cached) return cached;
	const env = schema.parse(process.env);
	const production = env.NODE_ENV === 'production';
	if (production && env.DEV_USER) {
		throw new Error('DEV_USER is for local development only and must not be set in production');
	}
	const dataDir = path.resolve(env.DATA_DIR);
	cached = {
		origin: env.ORIGIN,
		dataDir,
		databasePath: env.DATABASE_PATH ?? path.join(dataDir, 'giftdex.db'),
		imagesDir: path.join(dataDir, 'images'),
		backupsDir: path.join(dataDir, 'backups'),
		headers: {
			uid: env.AUTH_UID_HEADER.toLowerCase(),
			username: env.AUTH_USERNAME_HEADER.toLowerCase(),
			name: env.AUTH_NAME_HEADER.toLowerCase(),
			email: env.AUTH_EMAIL_HEADER.toLowerCase()
		},
		devUser: env.DEV_USER,
		version: env.APP_VERSION,
		production
	};
	return cached;
}

/** Only for tests. */
export function resetConfigForTests(): void {
	cached = undefined;
}
