import { defineConfig } from '@playwright/test';

const port = 4173;
const dataDir = '.e2e/data';

// Users come from Authentik headers; the tests set them per browser context (see tests/e2e/users.ts).
export default defineConfig({
	testDir: 'tests/e2e',
	testMatch: '**/*.e2e.ts',
	fullyParallel: false,
	workers: 1,
	retries: 0,
	use: { baseURL: `http://localhost:${port}`, locale: 'de-CH' },
	webServer: {
		command: `rm -rf .e2e && mkdir -p ${dataDir} && node build > .e2e/server.log 2>&1`,
		port,
		reuseExistingServer: false,
		env: {
			NODE_ENV: 'production',
			PORT: String(port),
			ORIGIN: `http://localhost:${port}`,
			DATA_DIR: dataDir,
			APP_VERSION: 'e2e'
		}
	}
});
