import { describe, expect, test } from 'bun:test';
import {
	baseDomain,
	extractFindings,
	getTransform,
	hostOf,
	runTransform,
	transformsFor,
	validIban
} from '#lib/osint2/transforms.js';
import type { TransformTarget } from '#lib/osint2/transforms.js';

const target = (
	label: string,
	type: TransformTarget['type'],
	fields: Record<string, string> = {}
): TransformTarget => ({
	id: 't1',
	label,
	type,
	fields
});

const labels = (text: string) =>
	extractFindings(text).map((finding) => `${finding.type}:${finding.label}`);

describe('text extraction', () => {
	test('finds the values of a mixed text', () => {
		const text = `Contact jane.doe@example.org or open https://news.example.de/story?id=7.
			Server 203.0.113.9, phone +49 30 12345678, handle @janedoe.
			File 5d41402abc4b2a76b9719d911017c592, wallet bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq.`;
		const found = labels(text);
		expect(found).toContain('email:jane.doe@example.org');
		expect(found).toContain('url:https://news.example.de/story?id=7');
		expect(found).toContain('ip:203.0.113.9');
		expect(found).toContain('phone:+493012345678');
		expect(found).toContain('hash:5d41402abc4b2a76b9719d911017c592');
		expect(found).toContain('crypto:bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq');
	});

	test('does not turn an e-mail or a URL into a second domain', () => {
		expect(labels('mail jane@example.org')).toEqual(['email:jane@example.org']);
		expect(labels('see https://www.example.org/a')).toEqual(['url:https://www.example.org/a']);
	});

	test('skips file names that look like domains', () => {
		expect(labels('picture.png and notes.txt but example.org')).toEqual(['domain:example.org']);
	});

	test('rejects impossible IPs and keeps real ones', () => {
		expect(labels('999.1.1.1 and 10.0.0.1')).toEqual(['ip:10.0.0.1']);
	});

	test('accepts only IBANs with a valid checksum', () => {
		expect(validIban('DE89 3704 0044 0532 0130 00')).toBe(true);
		expect(validIban('DE89 3704 0044 0532 0130 01')).toBe(false);
		expect(labels('pay to DE89 3704 0044 0532 0130 00 now')).toContain(
			'iban:DE89370400440532013000'
		);
	});

	test('keeps coordinates inside their ranges', () => {
		expect(labels('at 52.5200, 13.4050 sharp')).toContain('coordinates:52.52,13.405');
		expect(labels('at 95.5200, 13.4050')).not.toContain('coordinates:95.52,13.405');
	});

	test('dedupes by type and label and stays bounded', () => {
		const many = Array.from({ length: 300 }, (_, index) => `user${index}@example.org`).join(' ');
		const found = extractFindings(many);
		expect(found.length).toBeLessThanOrEqual(100);
		expect(new Set(found.map((item) => item.key)).size).toBe(found.length);
		expect(extractFindings('a@b.org a@b.org')).toHaveLength(1);
	});

	test('every finding carries a message key and a transform id', () => {
		for (const finding of extractFindings('x@y.org https://example.org')) {
			expect(finding.noteKey.startsWith('osintNote')).toBe(true);
			expect(finding.transformId).toBe('text-extract');
		}
	});

	test('a confidence factor lowers every proposal', () => {
		const normal = extractFindings('x@y.org')[0].confidence;
		const low = extractFindings('x@y.org', { factor: 0.5 })[0].confidence;
		expect(low).toBeCloseTo(normal * 0.5);
	});
});

describe('per-entity transforms', () => {
	test('an e-mail yields its domain', () => {
		const run = runTransform(getTransform('email-domain')!, target('jane@example.org', 'email'));
		expect(run.map((item) => `${item.type}:${item.label}`)).toEqual(['domain:example.org']);
		expect(run[0].transformId).toBe('email-domain');
	});

	test('a URL yields its host and, for subdomains, the base domain', () => {
		const run = runTransform(
			getTransform('url-host')!,
			target('https://mail.example.co.uk/inbox', 'url')
		);
		const found = run.map((item) => item.label);
		expect(found).toContain('mail.example.co.uk');
		expect(found).toContain('example.co.uk');
	});

	test('a username yields profile candidates, all uncertain', () => {
		const run = runTransform(getTransform('username-profiles')!, target('@Jane_Doe', 'username'));
		expect(run.length).toBe(9);
		expect(run.every((item) => item.confidence <= 0.25)).toBe(true);
		expect(run.map((item) => item.url)).toContain('https://github.com/Jane_Doe');
		expect(run.every((item) => item.noteKey === 'osintNoteProfileCandidate')).toBe(true);
	});

	test('a phone number is normalized and linked', () => {
		const run = runTransform(getTransform('phone-links')!, target('030 1234567', 'phone'));
		expect(run.map((item) => item.label)).toContain('+0301234567');
		expect(run.map((item) => item.label)).toContain('https://wa.me/0301234567');
	});

	test('coordinates yield map links with the numbers kept', () => {
		const run = runTransform(
			getTransform('coordinates-links')!,
			target('48.85,2.35', 'coordinates', { lat: '48.85', lng: '2.35' })
		);
		expect(run.some((item) => item.label.includes('openstreetmap'))).toBe(true);
		expect(run.some((item) => item.label.includes('google.com/maps?q=48.85,2.35'))).toBe(true);
	});

	test('a hash with no known algorithm yields nothing', () => {
		expect(runTransform(getTransform('hash-lookups')!, target('not-a-hash', 'hash'))).toEqual([]);
		const md5 = runTransform(
			getTransform('hash-lookups')!,
			target('5d41402abc4b2a76b9719d911017c592', 'hash')
		);
		expect(md5.map((item) => item.label).join(' ')).toContain('virustotal');
	});

	test('a note has no transform', () => {
		expect(transformsFor('note')).toEqual([]);
		expect(transformsFor('email').map((item) => item.id)).toEqual(['email-domain']);
	});

	test('host and base domain helpers', () => {
		expect(hostOf('https://www.Example.org/a')).toBe('example.org');
		expect(hostOf('not a url')).toBeNull();
		expect(baseDomain('mail.example.co.uk')).toBe('example.co.uk');
		expect(baseDomain('a.b.example.org')).toBe('example.org');
		expect(baseDomain('example.org')).toBe('example.org');
	});
});
