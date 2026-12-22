import { describe, expect, test } from 'bun:test';
import {
	CaptureError,
	captureUrl,
	checkHost,
	decodeEntities,
	isPrivateAddress,
	parseCapture,
	readMeta,
	readText,
	tagAttributes
} from '#lib/server/osint2/capture.js';

const PAGE = `<!doctype html>
<html lang="en">
<head>
	<meta charset="utf-8">
	<meta name="description" content="A &amp; B">
	<meta property="og:title" content="Open graph title">
	<link rel="canonical" href="/canonical">
	<title>  Example &mdash; page </title>
</head>
<body>
	<h1>Hello</h1>
	<script>alert('do not read me')</script>
	<style>.x { color: red }</style>
	<p>Second &amp; third line.</p>
	<a href="/relative">one</a>
	<a href="https://other.example/x">two</a>
	<a href="javascript:alert(1)">bad</a>
	<img src="/img/a.png"><img srcset="//cdn.example/b.png 2x">
</body>
</html>`;

describe('address safety', () => {
	test('private, loopback, link-local and metadata ranges are refused', () => {
		for (const address of [
			'127.0.0.1',
			'10.1.2.3',
			'172.16.0.1',
			'172.31.255.255',
			'192.168.1.1',
			'169.254.169.254',
			'100.64.0.1',
			'0.0.0.0',
			'224.0.0.1',
			'::1',
			'::',
			'fc00::1',
			'fe80::1',
			'ff02::1',
			'::ffff:127.0.0.1',
			'2001:db8::1'
		]) {
			expect(isPrivateAddress(address), address).toBe(true);
		}
	});

	test('public addresses pass', () => {
		for (const address of ['93.184.216.34', '8.8.8.8', '2606:4700:4700::1111', '172.32.0.1']) {
			expect(isPrivateAddress(address), address).toBe(false);
		}
	});

	test('malformed addresses are treated as unsafe', () => {
		expect(isPrivateAddress('999.1.1.1')).toBe(true);
		expect(isPrivateAddress('nonsense')).toBe(true);
	});

	test('internal names are refused even with a public address', () => {
		expect(checkHost('localhost', ['127.0.0.1'])).toBe('internal-name');
		expect(checkHost('db.internal', ['93.184.216.34'])).toBe('internal-name');
		expect(checkHost('printer.local', ['93.184.216.34'])).toBe('internal-name');
		expect(checkHost('example.org', [])).toBe('unresolved');
		expect(checkHost('example.org', ['10.0.0.1'])).toBe('private-address');
		expect(checkHost('example.org', ['93.184.216.34'])).toBeNull();
	});
});

describe('HTML reading', () => {
	test('decodes named, decimal and hex entities', () => {
		expect(decodeEntities('A &amp; B &lt;c&gt; &#65; &#x42; &nbsp; &unknown;')).toBe(
			'A & B <c> A B   &unknown;'
		);
	});

	test('reads attributes in every quoting style', () => {
		expect(tagAttributes(`<meta name="x" content='y z' data-a=bare />`)).toEqual({
			name: 'x',
			content: 'y z',
			'data-a': 'bare'
		});
	});

	test('collects meta tags, canonical, charset and language', () => {
		const meta = readMeta(PAGE);
		expect(meta.charset).toBe('utf-8');
		expect(meta.description).toBe('A & B');
		expect(meta['og:title']).toBe('Open graph title');
		expect(meta.canonical).toBe('/canonical');
		expect(meta.lang).toBe('en');
	});

	test('text keeps the reading order and drops scripts and styles', () => {
		const lines = readText(PAGE);
		expect(lines).toContain('Hello');
		expect(lines).toContain('Second & third line.');
		expect(lines.join(' ')).not.toContain('alert');
		expect(lines.join(' ')).not.toContain('color: red');
	});

	test('links resolve against the page and non-http links are dropped', () => {
		const parsed = parseCapture(PAGE, 'https://example.org/page');
		expect(parsed.links).toContain('https://example.org/relative');
		expect(parsed.links).toContain('https://other.example/x');
		expect(parsed.links.some((link) => link.startsWith('javascript:'))).toBe(false);
	});

	test('images resolve from src and srcset', () => {
		const parsed = parseCapture(PAGE, 'https://example.org/page');
		expect(parsed.images).toContain('https://example.org/img/a.png');
		expect(parsed.images).toContain('https://cdn.example/b.png');
	});

	test('the title is decoded and trimmed', () => {
		expect(parseCapture(PAGE, 'https://example.org/').title).toBe('Example — page');
	});
});

describe('captureUrl', () => {
	const publicLookup = async () => ['93.184.216.34'];
	const html = (body = '<title>ok</title><p>hello</p>') =>
		new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' } });

	test('fetches and parses a public page', async () => {
		const result = await captureUrl('https://example.org/page', {
			lookupHost: publicLookup,
			fetchImpl: (async () => html()) as unknown as typeof fetch
		});
		expect(result.status).toBe(200);
		expect(result.title).toBe('ok');
		expect(result.text.join('\n')).toContain('hello');
		expect(result.finalUrl).toBe('https://example.org/page');
		expect(result.capturedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
	});

	test('refuses a private target before fetching', async () => {
		let called = false;
		const fetchImpl = (async () => {
			called = true;
			return html();
		}) as unknown as typeof fetch;
		await expect(
			captureUrl('http://127.0.0.1/admin', { lookupHost: publicLookup, fetchImpl })
		).rejects.toMatchObject({ code: 'blocked-private-address' });
		await expect(
			captureUrl('https://db.internal/secret', {
				lookupHost: async () => ['93.184.216.34'],
				fetchImpl
			})
		).rejects.toMatchObject({ code: 'blocked-internal-name' });
		expect(called).toBe(false);
	});

	test('refuses a redirect into the local network', async () => {
		const fetchImpl = (async () =>
			new Response(null, {
				status: 302,
				headers: { location: 'http://10.0.0.5/secret' }
			})) as unknown as typeof fetch;
		await expect(
			captureUrl('https://example.org/', { lookupHost: publicLookup, fetchImpl })
		).rejects.toMatchObject({ code: 'blocked-private-address' });
	});

	test('follows public redirects and remembers them', async () => {
		const answers = [
			new Response(null, { status: 301, headers: { location: 'https://example.org/next' } }),
			html()
		];
		const fetchImpl = (async () => answers.shift()!) as unknown as typeof fetch;
		const result = await captureUrl('https://example.org/', {
			lookupHost: publicLookup,
			fetchImpl
		});
		expect(result.redirects).toEqual(['https://example.org/next']);
		expect(result.finalUrl).toBe('https://example.org/next');
	});

	test('stops after too many redirects', async () => {
		const fetchImpl = (async () =>
			new Response(null, {
				status: 302,
				headers: { location: 'https://example.org/again' }
			})) as unknown as typeof fetch;
		await expect(
			captureUrl('https://example.org/', { lookupHost: publicLookup, fetchImpl, maxRedirects: 2 })
		).rejects.toMatchObject({ code: 'too-many-redirects' });
	});

	test('caps the body and says it did', async () => {
		const big = `<title>big</title><p>${'x'.repeat(5000)}</p>`;
		const result = await captureUrl('https://example.org/', {
			lookupHost: publicLookup,
			fetchImpl: (async () => html(big)) as unknown as typeof fetch,
			maxBytes: 100
		});
		expect(result.truncated).toBe(true);
		expect(result.bytes).toBe(100);
		expect(result.html.length).toBe(100);
	});

	test('refuses binary pages', async () => {
		await expect(
			captureUrl('https://example.org/file.pdf', {
				lookupHost: publicLookup,
				fetchImpl: (async () =>
					new Response('%PDF-1.4', {
						headers: { 'content-type': 'application/pdf' }
					})) as unknown as typeof fetch
			})
		).rejects.toMatchObject({ code: 'unsupported-type' });
	});

	test('rejects non-http schemes and credentials in the URL', async () => {
		await expect(
			captureUrl('file:///etc/passwd', { lookupHost: publicLookup })
		).rejects.toBeInstanceOf(CaptureError);
		await expect(
			captureUrl('https://user:pass@example.org/', { lookupHost: publicLookup })
		).rejects.toMatchObject({ code: 'invalid-url' });
		await expect(captureUrl('   ', { lookupHost: publicLookup })).rejects.toMatchObject({
			code: 'missing-url'
		});
	});

	test('a network failure becomes a code, not a raw error', async () => {
		const fetchImpl = (async () => {
			throw new Error('ECONNREFUSED');
		}) as unknown as typeof fetch;
		await expect(
			captureUrl('https://example.org/', { lookupHost: publicLookup, fetchImpl })
		).rejects.toMatchObject({ code: 'unreachable' });
	});
});
