// Tests use the in-memory store unless a throwaway TEST_DATABASE_URL is provided.
if (!process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = '';
// Never call the live server-side data API from unit/e2e tests.
process.env.API_BASE_URL = '';

import { afterEach, beforeEach, mock } from 'bun:test';

// Every test gets the same environment. Without this, one file's token or
// base URL leaks into the next and signature/header assertions fail depending
// on file order.
const envSnapshot: Record<string, string | undefined> = {};
beforeEach(() => {
	for (const key of Object.keys(process.env)) envSnapshot[key] = process.env[key];
});
afterEach(() => {
	for (const key of Object.keys(process.env)) {
		if (!(key in envSnapshot)) delete process.env[key];
	}
	Object.assign(process.env, envSnapshot);
	for (const key of Object.keys(envSnapshot)) {
		if (envSnapshot[key] === undefined) delete process.env[key];
	}
});

// unplugin-icons virtual modules are only available through Vite. Stub them for unit tests.
for (const name of [
	'book-open',
	'map',
	'chart-column',
	'globe',
	'languages',
	'scan-eye',
	'radio',
	'megaphone',
	'users-round'
]) {
	mock.module(`~icons/lucide/${name}`, () => ({ default: () => null }));
}
