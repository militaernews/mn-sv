// Tests use the in-memory store unless a throwaway TEST_DATABASE_URL is provided.
if (!process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = '';
// Never call the live server-side data API from unit/e2e tests.
process.env.MN_DATA_API_URL = '';

import { mock } from 'bun:test';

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
