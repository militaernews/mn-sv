import { describe, expect, test } from 'bun:test';

const de = JSON.parse(await Bun.file('messages/de.json').text()) as Record<string, string>;
const en = JSON.parse(await Bun.file('messages/en.json').text()) as Record<string, string>;

describe('translations', () => {
	test('both languages contain the same keys', () => {
		const deKeys = Object.keys(de).sort();
		const enKeys = Object.keys(en).sort();
		expect(deKeys).toEqual(enKeys);
	});

	test('no translation is empty', () => {
		for (const [key, value] of Object.entries({ ...de, ...en })) {
			expect(value.trim(), `${key} must not be empty`).not.toBe('');
		}
	});

	test('the access and limits UI is translated', () => {
		for (const key of [
			'profileDaily',
			'profileLeft',
			'profileProjected',
			'profileUnlimited',
			'adminTitle',
			'adminTelemetryTitle',
			'adminInvitesTitle',
			'inviteTitle',
			'inviteAccept',
			'loginWebapp',
			'webappTitle',
			'webappOpenBot'
		]) {
			expect(de[key], `de.${key}`).toBeTruthy();
			expect(en[key], `en.${key}`).toBeTruthy();
		}
	});

	test('German and English texts are actually different', () => {
		let different = 0;
		for (const key of Object.keys(de)) {
			if (de[key] !== en[key]) different++;
		}
		expect(different).toBeGreaterThan(100);
	});

	test('placeholder keys for error and gate flows exist', () => {
		for (const key of [
			'errorNotFoundTitle',
			'errorNoAccess',
			'errorReport',
			'gateTitle',
			'gateRemaining',
			'navLogin',
			'navProfile',
			'navSettings'
		]) {
			expect(de[key]).toBeTruthy();
			expect(en[key]).toBeTruthy();
		}
	});
});
