/** Layer boundaries.
 *
 * - Browser code never imports server modules (SvelteKit enforces this at build
 *   time for `lib/server`; this test fails earlier and names the file).
 * - Server modules stay UI-free: no Svelte components and no `$app/*`, so they
 *   can be tested without Vite.
 * - The site never imports the Rust backend; it reaches data only over HTTP.
 * - Frontend tests stay off server modules, so the layers can run separately.
 */
import { describe, expect, test } from 'bun:test';
import { Glob } from 'bun';
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';

const ROOT = new URL('../..', import.meta.url).pathname;
const SRC = `${ROOT}frontend/src`;

function sources(dir: string, pattern = '**/*.{ts,svelte}') {
	return [...new Glob(pattern).scanSync({ cwd: dir, absolute: true })].filter(
		(file) => !file.includes('/paraglide/')
	);
}

function imports(file: string): string[] {
	const text = readFileSync(file, 'utf8');
	const specs = [
		...text.matchAll(/(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]/g),
		...text.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g),
		...text.matchAll(/^\s*import\s*['"]([^'"]+)['"]/gm)
	];
	return specs.map((match) => match[1]);
}

const isServerFile = (file: string) =>
	file.includes('/lib/server/') || /(\.server\.ts|\/\+server\.ts)$/.test(file);
const isServerImport = (spec: string) => /(^|[/#$])lib\/server(\/|$)/.test(spec);

function violations(files: string[], bad: (spec: string) => boolean) {
	return files.flatMap((file) =>
		imports(file)
			.filter(bad)
			.map((spec) => `${relative(ROOT, file)} -> ${spec}`)
	);
}

describe('layer boundaries', () => {
	const all = sources(SRC);

	test('browser code does not import server modules', () => {
		const client = all.filter((file) => !isServerFile(file));
		expect(violations(client, isServerImport)).toEqual([]);
	});

	test('server modules do not import UI code', () => {
		const server = all.filter((file) => file.includes('/lib/server/'));
		expect(server.length).toBeGreaterThan(0);
		expect(
			violations(server, (spec) => spec.endsWith('.svelte') || spec.startsWith('$app/'))
		).toEqual([]);
	});

	test('the site never imports the backend sources', () => {
		expect(violations(all, (spec) => /(^|\/)backend\//.test(spec))).toEqual([]);
	});

	test('frontend tests do not import server modules', () => {
		const tests = sources(`${ROOT}tests/frontend`, '**/*.ts');
		expect(violations(tests, isServerImport)).toEqual([]);
	});
});
