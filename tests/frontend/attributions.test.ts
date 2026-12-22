/** The licence list against what the repository really uses. */
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'bun:test';
import { Glob } from 'bun';
import { ATTRIBUTIONS, GROUPS, LICENSES } from '#lib/attributions.js';
import { BASES, creditFor } from '#lib/geo/bases.js';

const HERE = 'the list is frontend/src/lib/attributions.ts';
const read = (path: string) => readFileSync(path, 'utf8');
const listed = (kind: 'npm' | 'crates' | 'pip') =>
	ATTRIBUTIONS.flatMap((item) => item[kind] ?? []).sort();
const unique = (names: Iterable<string>) => [...new Set(names)].sort();

describe('licence list', () => {
	test('names are unique, links are HTTPS and every group has entries', () => {
		const names = ATTRIBUTIONS.map(({ name }) => name);
		expect(new Set(names).size).toBe(names.length);
		for (const { url, name } of ATTRIBUTIONS) expect(url, name).toMatch(/^https:\/\//);
		expect(unique(ATTRIBUTIONS.map(({ group }) => group))).toEqual([...GROUPS].sort());
	});

	test('every entry states a known licence and says what it does in every language', () => {
		for (const { name, licenses, note } of ATTRIBUTIONS) {
			expect(licenses.length, name).toBeGreaterThan(0);
			for (const license of licenses) expect(Object.keys(LICENSES), name).toContain(license);
			for (const lang of ['en', 'de', 'uk'] as const) expect(note[lang], name).toMatch(/\.$/);
		}
	});

	test('has everything the maps in Geo credit', () => {
		const some = { type: 'FeatureCollection' as const, features: [] };
		const all = { three: true, day: '2026-01-01', heat: some, aircraft: some, sea: true };
		const text = ATTRIBUTIONS.map(({ name, note }) => `${name} ${note.en}`).join(' ');
		for (const base of BASES)
			for (const source of creditFor(base, all).matchAll(/[A-Za-z][\w. -]*\w/g))
				if (!/^(CC-BY-SA|ODbL)$/.test(source[0])) expect(text, source[0]).toContain(source[0]);
	});

	test('has every npm package the site imports, and no other', async () => {
		const known = Object.keys({
			...JSON.parse(read('package.json')).dependencies,
			...JSON.parse(read('package.json')).devDependencies
		});
		const files = [
			'vite.config.ts',
			...(await Array.fromAsync(new Glob('frontend/src/**/*.{ts,svelte,css}').scan('.')))
		].filter((file) => !file.includes('/paraglide/'));
		const imported = files.flatMap((file) => {
			const source = read(file);
			const names = source.matchAll(/(?:from|import|import\(|@import|@plugin)\s*['"]([^'"]+)['"]/g);
			return [...names].flatMap(([, path]) => {
				const icons = path.match(/^~icons\/([^/]+)\//);
				if (icons) return `@iconify-json/${icons[1]}`;
				return known.filter((name) => path === name || path.startsWith(`${name}/`));
			});
		});
		expect(listed('npm'), HERE).toEqual(unique(imported));
	});

	test('states the licences the installed packages state', () => {
		for (const { name, npm = [], licenses } of ATTRIBUTIONS)
			for (const pack of npm)
				expect(licenses, name).toContain(
					JSON.parse(read(`node_modules/${pack}/package.json`)).license
				);
	});

	test('has every crate and Python library, and no other', async () => {
		const manifests = await Array.fromAsync(new Glob('backend/**/Cargo.toml').scan('.'));
		const crates = manifests
			.filter((file) => !file.includes('/target/'))
			.flatMap((file) =>
				read(file)
					.split(/^\[/m)
					.filter((part) => /^(workspace\.)?dependencies\]/.test(part))
					.flatMap((part) => [...part.matchAll(/^([a-z][\w-]*)(?:\.workspace)?\s*=\s*(.*)$/gm)])
					.filter(([, , value]) => !/path\s*=/.test(value))
					.map(([, name]) => name)
			)
			.filter((name) => !['mn-core', 'viz-core'].includes(name));
		expect(listed('crates'), HERE).toEqual(unique(crates));

		const python = read('litfass/server/requirements.txt').matchAll(/^([a-z][\w-]*)/gm);
		expect(listed('pip'), HERE).toEqual(unique([...python].map(([, name]) => name)));
	});
});
