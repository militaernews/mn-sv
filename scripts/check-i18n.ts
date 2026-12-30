#!/usr/bin/env bun
/** Deterministic message check for CI and local runs.
 *
 * 1. Every message key used statically in frontend code exists in all catalogs.
 * 2. en, de and uk have the same keys, none empty, with matching placeholders.
 *
 * A commit that references a missing key (like the Intel text removals during the
 * OSINT experiment) fails here before a build or deploy notices too late. */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const languages = ['en', 'de', 'uk'] as const;
const catalogs: Record<string, Record<string, string>> = {};

for (const language of languages) {
	const path = join(root, 'messages', `${language}.json`);
	catalogs[language] = JSON.parse(readFileSync(path, 'utf8')) as Record<string, string>;
}

const errors: string[] = [];
const paraglideConfig = join(root, 'project.inlang', 'paraglide.config.js');
if (!existsSync(paraglideConfig)) {
	errors.push(
		'project.inlang/paraglide.config.js is missing; CLI and Vite must share the output mode'
	);
} else {
	const config = (await import(pathToFileURL(paraglideConfig).href)).default as
		{ outputStructure?: string; strategy?: string[] } | undefined;
	if (config?.outputStructure !== 'locale-modules') {
		errors.push(
			'paraglide config must use outputStructure locale-modules (one file per language, not one per message)'
		);
	}
	const expected = ['localStorage', 'preferredLanguage', 'baseLocale'];
	if (JSON.stringify(config?.strategy) !== JSON.stringify(expected)) {
		errors.push(
			`paraglide config strategy must be ${JSON.stringify(expected)} like vite.config.ts`
		);
	}
	const compiledMessages = join(root, 'frontend', 'src', 'lib', 'paraglide', 'messages');
	if (existsSync(compiledMessages) && readdirSync(compiledMessages).length > 10) {
		errors.push(
			'paraglide compiled more than 10 message files; run bun run i18n:compile with locale-modules'
		);
	}
}
const enKeys = Object.keys(catalogs.en);
const enSet = new Set(enKeys);
for (const language of ['de', 'uk'] as const) {
	const keys = Object.keys(catalogs[language]);
	for (const key of enKeys) {
		if (!(key in catalogs[language])) errors.push(`messages/${language}.json: missing key ${key}`);
	}
	for (const key of keys) {
		if (!(key in catalogs.en)) errors.push(`messages/${language}.json: extra key ${key}`);
	}
}
for (const language of languages) {
	for (const [key, value] of Object.entries(catalogs[language])) {
		if (typeof value !== 'string' || !value.trim()) {
			errors.push(`messages/${language}.json: ${key} is empty`);
		}
	}
}
const placeholders = (value: string) =>
	[...value.matchAll(/\{(\w+)\}/g)]
		.map((match) => match[1])
		.sort()
		.join(',');
for (const language of ['de', 'uk'] as const) {
	for (const key of enKeys) {
		if (!(key in catalogs[language])) continue;
		if (placeholders(catalogs[language][key]) !== placeholders(catalogs.en[key])) {
			errors.push(`messages/${language}.json: placeholders differ for ${key}`);
		}
	}
}

const ignore = new Set(['test', 'exec', 'match', 'replace', 'search', 'split']);
const used = new Map<string, string[]>();
const walk = (dir: string): string[] =>
	readdirSync(dir).flatMap((name) => {
		const full = join(dir, name);
		if (statSync(full).isDirectory()) return name === 'paraglide' ? [] : walk(full);
		return /\.(ts|svelte)$/.test(name) ? [full] : [];
	});
const record = (key: string, file: string) => {
	const files = used.get(key) ?? [];
	files.push(relative(root, file));
	used.set(key, files);
};

for (const file of walk(join(root, 'frontend', 'src'))) {
	const text = readFileSync(file, 'utf8');
	for (const match of text.matchAll(/(?<![\w.])m\.([a-zA-Z][A-Za-z0-9_]*)\b/g)) {
		const key = match[1];
		if (!ignore.has(key)) record(key, file);
	}
	for (const match of text.matchAll(/\bmsg\(\s*['"]([a-zA-Z][A-Za-z0-9_]*)['"]/g)) {
		record(match[1], file);
	}
}

for (const [key, files] of [...used.entries()].sort(([a], [b]) => a.localeCompare(b))) {
	if (!enSet.has(key)) {
		errors.push(`messages: key ${key} used in ${files[0]} is missing from messages/en.json`);
	}
}

if (errors.length) {
	for (const error of errors) console.error(`ERROR ${error}`);
	console.error(`\n${errors.length} message problem(s) found.`);
	process.exit(1);
}
console.log(
	`messages ok: ${enKeys.length} keys in ${languages.join('/')}, ${used.size} keys referenced in code`
);
