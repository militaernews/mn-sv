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
	'users-round',
	'calculator',
	'radar',
	'rss',
	'house',
	'layout-grid',
	'newspaper',
	'network',
	'scale',
	'heart',
	'inbox',
	'flask-conical',
	'scroll-text',
	'info',
	'gem',
	'settings',
	'user-round',
	'palette',
	'repeat',
	'file-text',
	'shield',
	'gift',
	'key-round'
]) {
	mock.module(`~icons/lucide/${name}`, () => ({ default: () => null }));
}
