import { describe, expect, test } from 'bun:test';
import { renderBrandSvg } from '../../frontend/src/lib/brandTemplate.js';

const base = {
	line1: 'MILITÄR',
	line2: 'NEWS',
	subline: '',
	variant: 'wide' as const,
	accent: '#2ec5ff'
};

const fontSize = (svg: string) => Number(svg.match(/font-size="([\d.]+)"/)?.[1] ?? 0);

describe('brand template', () => {
	test('uses the wide canvas and keeps text editable', () => {
		const svg = renderBrandSvg(base);
		expect(svg).toContain('viewBox="0 0 1600 900"');
		expect(svg).toContain('<text');
		expect(svg).toContain('MILITÄR');
	});

	test('uses the square canvas for the talk variant', () => {
		const svg = renderBrandSvg({ ...base, variant: 'talk' });
		expect(svg).toContain('viewBox="0 0 1080 1080"');
	});

	test('escapes user text', () => {
		const svg = renderBrandSvg({ ...base, line1: '<script>&"</script>' });
		expect(svg).not.toContain('<script>');
		expect(svg).toContain('&lt;script&gt;&amp;&quot;&lt;/script&gt;');
	});

	test('omits the subline when empty', () => {
		expect(renderBrandSvg(base).match(/<text/g)).toHaveLength(2);
		expect(renderBrandSvg({ ...base, subline: 'Sub' }).match(/<text/g)).toHaveLength(3);
	});

	test('draws glyph outlines in PNG mode', async () => {
		const fontBuffer = await Bun.file('frontend/static/fonts/BlackedOut-Regular.otf').arrayBuffer();
		const svg = renderBrandSvg({ ...base, line1: 'Ä–G', fontBuffer, outlineText: true });
		expect(svg).not.toContain('<text');
		expect((svg.match(/<path/g) ?? []).length).toBeGreaterThan(4);
	});

	test('shrinks long lines to fit the canvas', async () => {
		const fontBuffer = await Bun.file('frontend/static/fonts/BlackedOut-Regular.otf').arrayBuffer();
		const short = fontSize(renderBrandSvg({ ...base, fontBuffer }));
		const long = fontSize(
			renderBrandSvg({ ...base, line1: 'MILITÄR–NEWS MILITÄR–NEWS MILITÄR–NEWS', fontBuffer })
		);
		expect(short).toBe(180);
		expect(long).toBeLessThan(short);
	});

	test('keeps descenders inside the canvas', async () => {
		const fontBuffer = await Bun.file('frontend/static/fonts/BlackedOut-Regular.otf').arrayBuffer();
		const svg = renderBrandSvg({ ...base, line2: 'ÄÖÜß g', fontBuffer, outlineText: true });
		const baselines = [...svg.matchAll(/<path d="[^"]*" fill="#f2fbff"/g)].length;
		expect(baselines).toBeGreaterThan(0);
		expect(svg).toContain('viewBox="0 0 1600 900"');
	});
});

test('umlaut glyphs do not inflate the layout of later lines', async () => {
	const fontBuffer = await Bun.file('frontend/static/fonts/BlackedOut-Regular.otf').arrayBuffer();
	const svg = renderBrandSvg({
		...base,
		line1: 'ä',
		line2: 'NEWS',
		fontBuffer,
		outlineText: true
	});
	const starts = [...svg.matchAll(/<path d="M([\d.]+) [^"]+" fill="#f2fbff"\/>/g)].map((match) =>
		Number(match[1])
	);
	// One glyph on line 1, four on line 2; all five stay centred on the 1600px canvas.
	expect(starts).toHaveLength(5);
	expect(Math.min(...starts)).toBeGreaterThan(500);
	expect(Math.max(...starts)).toBeLessThan(1100);
});

test('login sessions are signed and expire', async () => {
	const { createSession, readSession, clearSession, verifyTelegramLogin } =
		await import('../../frontend/src/lib/server/auth/auth.js');
	process.env.SESSION_SECRET = 'test-secret';
	const store = new Map<string, string>();
	const cookies = {
		get: (name: string) => store.get(name),
		set: (name: string, value: string) => void store.set(name, value),
		delete: (name: string) => void store.delete(name)
	};
	expect(readSession(cookies as never)).toBeNull();
	createSession(cookies as never, { sub: '42', name: 'Ana', provider: 'google' });
	expect(readSession(cookies as never)?.name).toBe('Ana');
	store.set('mn-session', store.get('mn-session')!.slice(0, -2) + 'xx');
	expect(readSession(cookies as never)).toBeNull();
	clearSession(cookies as never);
	expect(readSession(cookies as never)).toBeNull();
	delete process.env.SESSION_SECRET;
});

test('telegram login callbacks are verified', async () => {
	const { createHash, createHmac } = await import('node:crypto');
	const { verifyTelegramLogin } = await import('../../frontend/src/lib/server/auth/auth.js');
	const token = 'test-bot-token';
	const params = new URLSearchParams({ id: '7', first_name: 'Ana', auth_date: '1' });
	const check = [...params.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([k, v]) => `${k}=${v}`)
		.join('\n');
	const secret = createHash('sha256').update(token).digest();
	params.set('hash', createHmac('sha256', secret).update(check).digest('hex'));
	process.env.TELEGRAM_BOT_TOKEN = token;
	expect(verifyTelegramLogin(params)?.sub).toBe('7');
	params.set('first_name', 'Other');
	expect(verifyTelegramLogin(params)).toBeNull();
	delete process.env.TELEGRAM_BOT_TOKEN;
});

test('watermark defaults to the green/white wordmark', () => {
	const baseInput = { ...base, fontBuffer: undefined };
	expect(renderBrandSvg(baseInput)).toContain('#00ff00');
	expect(renderBrandSvg({ ...baseInput, watermark: 'none' })).not.toContain('#00ff00');
	const custom = renderBrandSvg({
		...baseInput,
		watermark: 'custom',
		watermarkData: 'data:image/png;base64,iVBORw0KGgo='
	});
	expect(custom).toContain('<image href="data:image/png;base64,');
	expect(renderBrandSvg({ ...baseInput, watermark: 'custom' })).not.toContain('<image');
});
