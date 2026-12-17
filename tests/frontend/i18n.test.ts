import { describe, expect, test } from 'bun:test';

const en = JSON.parse(await Bun.file('messages/en.json').text()) as Record<string, string>;
const de = JSON.parse(await Bun.file('messages/de.json').text()) as Record<string, string>;
const uk = JSON.parse(await Bun.file('messages/uk.json').text()) as Record<string, string>;
const translations = { de, uk };

describe('translations', () => {
	test('all languages contain the same keys', () => {
		const enKeys = Object.keys(en).sort();
		expect(Object.keys(de).sort()).toEqual(enKeys);
		expect(Object.keys(uk).sort()).toEqual(enKeys);
	});

	test('no translation is empty', () => {
		for (const [key, value] of Object.entries({ ...de, ...uk, ...en })) {
			expect(value.trim(), `${key} must not be empty`).not.toBe('');
		}
	});

	test('every translation keeps the same placeholders', () => {
		const placeholders = (value: string) =>
			[...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
		for (const [code, messages] of Object.entries(translations)) {
			for (const [key, value] of Object.entries(messages)) {
				expect(placeholders(value), `${code}.${key}`).toEqual(placeholders(en[key] ?? ''));
			}
		}
	});

	test('the access and limits UI is translated', () => {
		for (const key of [
			'profileUsesToday',
			'profileLeft',
			'profileProjected',
			'profileUnlimited',
			'adminTitle',
			'adminTelemetryTitle',
			'adminInvitesTitle',
			'inviteTitle',
			'inviteAccept',
			'webappTitle',
			'webappOpenBot'
		]) {
			expect(de[key], `de.${key}`).toBeTruthy();
			expect(uk[key], `uk.${key}`).toBeTruthy();
			expect(en[key], `en.${key}`).toBeTruthy();
		}
	});

	test('German, Ukrainian and English texts are actually different', () => {
		for (const [code, messages] of Object.entries(translations)) {
			let different = 0;
			for (const key of Object.keys(messages)) {
				if (messages[key] !== en[key]) different++;
			}
			expect(different, `${code} differs from en`).toBeGreaterThan(100);
		}
	});

	test('placeholder keys for error and login flows exist', () => {
		for (const key of [
			'errorNotFoundTitle',
			'errorNoAccess',
			'errorReport',
			'navLogin',
			'navProfile',
			'navSettings'
		]) {
			expect(de[key]).toBeTruthy();
			expect(uk[key]).toBeTruthy();
			expect(en[key]).toBeTruthy();
		}
	});
});
