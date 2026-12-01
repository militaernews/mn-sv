import { afterAll, beforeEach, describe, expect, test } from 'bun:test';
import { invalidate } from '#lib/server/core/cache.js';
import { getChartWatermark, setChartWatermark } from '#lib/server/data/dataApi.js';
import { DEFAULT_CHART_WATERMARK, type ChartWatermark } from '#lib/brandWatermark.js';

const originalFetch = globalThis.fetch;
let calls: { url: string; method: string; body: string }[] = [];

function mock(reply: (url: URL, init?: RequestInit) => Response | Promise<Response>) {
	calls = [];
	globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
		calls.push({ url: String(url), method: init?.method ?? 'GET', body: String(init?.body ?? '') });
		return reply(new URL(String(url)), init);
	}) as typeof fetch;
}

describe('chart watermark setting', () => {
	beforeEach(() => {
		process.env.API_BASE_URL = 'http://data.test';
		process.env.BACKEND_API_KEY = 'key';
		invalidate();
	});

	afterAll(() => {
		globalThis.fetch = originalFetch;
	});

	test('reads and normalises the stored value, including the old single corner', async () => {
		mock(() => Response.json({ value: { asset: 'logo', position: 'top-right', opacity: 0.456 } }));
		expect(await getChartWatermark()).toEqual({
			asset: 'logo',
			positions: ['top-right'],
			opacity: 0.46
		});
		expect(calls[0].url).toBe('http://data.test/setting?key=chart_watermark');
	});

	test('falls back to the default when nothing is stored', async () => {
		mock(() => Response.json({ key: 'chart_watermark', value: null }));
		expect(await getChartWatermark()).toEqual(DEFAULT_CHART_WATERMARK);
	});

	test('falls back to the default when the backend is down', async () => {
		mock(() => {
			throw new TypeError('fetch failed');
		});
		expect(await getChartWatermark()).toEqual(DEFAULT_CHART_WATERMARK);
	});

	test('falls back to the default without a backend', async () => {
		delete process.env.API_BASE_URL;
		mock(() => Response.json({}));
		expect(await getChartWatermark()).toEqual(DEFAULT_CHART_WATERMARK);
		expect(calls).toHaveLength(0);
	});

	test('writes the setting and drops the cached value', async () => {
		let stored: unknown = { asset: 'wordmark', position: 'bottom-left', opacity: 1 };
		mock(async (url, init) => {
			if (init?.method === 'POST') {
				stored = JSON.parse(String(init.body)).value;
				return Response.json({ ok: true });
			}
			return Response.json({ value: stored });
		});
		expect((await getChartWatermark()).asset).toBe('wordmark');
		const corners: ChartWatermark['positions'] = ['bottom-right', 'top-left'];
		const saved = await setChartWatermark({ asset: 'none', positions: corners, opacity: 0.5 });
		expect(saved).toEqual({ asset: 'none', positions: corners, opacity: 0.5 });
		const post = calls.find((call) => call.method === 'POST');
		expect(post?.url).toBe('http://data.test/setting');
		expect(JSON.parse(post?.body ?? '{}')).toEqual({
			key: 'chart_watermark',
			value: { asset: 'none', positions: corners, opacity: 0.5 }
		});
		expect((await getChartWatermark()).asset).toBe('none');
	});

	test('a failed write throws so the endpoint can report it', async () => {
		mock(() => new Response('boom', { status: 500 }));
		await expect(
			setChartWatermark({ asset: 'logo', position: 'top-left', opacity: 1 })
		).rejects.toThrow();
	});
});
