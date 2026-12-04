import { beforeEach } from 'vitest';
import { resetDatabaseForTests } from '#lib/server/db/index.ts';

process.env.DATA_DIR ??= `${process.cwd()}/.test-data`;

beforeEach(() => {
	resetDatabaseForTests();
});
