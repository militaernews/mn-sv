import { describe, expect, test } from 'bun:test';
import { cached, invalidate, publicCache } from '#lib/server/core/cache.js';

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

describe('server cache', () => {
	test('serves a fresh value without loading it again', async () => {
		let calls = 0;
		const load = async () => ++calls;
		expect(await cached('cache:test:fresh', { ttlMs: 60_000 }, load)).toBe(1);
		expect(await cached('cache:test:fresh', { ttlMs: 60_000 }, load)).toBe(1);
		expect(calls).toBe(1);
	});

	test('shares one in-flight load between concurrent callers', async () => {
		let calls = 0;
		const load = async () => {
			calls += 1;
			await wait();
			return calls;
		};
		const values = await Promise.all([
			cached('cache:test:inflight', { ttlMs: 60_000 }, load),
			cached('cache:test:inflight', { ttlMs: 60_000 }, load)
		]);
		expect(values).toEqual([1, 1]);
		expect(calls).toBe(1);
	});

	test('serves stale at once and refreshes in the background', async () => {
		let calls = 0;
		const load = async () => ++calls;
		const options = { ttlMs: 10, swr: true };
		expect(await cached('cache:test:swr', options, load)).toBe(1);
		await wait(20);
		// Expired: the old value comes back immediately while a refresh starts.
		expect(await cached('cache:test:swr', options, load)).toBe(1);
		expect(calls).toBe(2);
		await wait();
		expect(await cached('cache:test:swr', options, load)).toBe(2);
	});

	test('without swr an expired value blocks until it is refreshed', async () => {
		let calls = 0;
		const load = async () => {
			calls += 1;
			await wait();
			return calls;
		};
		expect(await cached('cache:test:blocking', { ttlMs: 0 }, load)).toBe(1);
		expect(await cached('cache:test:blocking', { ttlMs: 0 }, load)).toBe(2);
	});

	test('keeps the last good value when a refresh fails', async () => {
		let fail = false;
		const load = async () => {
			if (fail) throw new Error('offline');
			return 'ok';
		};
		expect(await cached('cache:test:error', { ttlMs: 0, swr: true }, load)).toBe('ok');
		fail = true;
		expect(await cached('cache:test:error', { ttlMs: 0, swr: true }, load)).toBe('ok');
		await wait();
		expect(await cached('cache:test:error', { ttlMs: 0, swr: true }, load)).toBe('ok');
	});

	test('invalidate drops one key or everything', async () => {
		let calls = 0;
		const load = async () => ++calls;
		await cached('cache:test:drop', { ttlMs: 60_000 }, load);
		invalidate('cache:test:drop');
		expect(await cached('cache:test:drop', { ttlMs: 60_000 }, load)).toBe(2);
		invalidate();
		expect(await cached('cache:test:drop', { ttlMs: 60_000 }, load)).toBe(3);
	});

	test('evicts the oldest entry when the cache is full', async () => {
		invalidate();
		let loads = 0;
		const load = async () => ++loads;
		const options = { ttlMs: 60_000 };
		for (let i = 0; i < 200; i++) await cached(`cache:test:fill:${i}`, options, load);
		expect(loads).toBe(200);
		await cached('cache:test:fill:extra', options, load);
		// The oldest key was evicted; a recent one is still served from memory.
		await cached('cache:test:fill:0', options, load);
		await cached('cache:test:fill:199', options, load);
		expect(loads).toBe(202);
		invalidate();
	});

	test('backs off SWR retries after a failed background refresh', async () => {
		let calls = 0;
		let fail = false;
		const load = async () => {
			calls += 1;
			if (fail) throw new Error('offline');
			return `v${calls}`;
		};
		const options = { ttlMs: 10, swr: true, retryMs: 60 };
		expect(await cached('cache:test:swr-retry', options, load)).toBe('v1');
		fail = true;
		await wait(20);
		expect(await cached('cache:test:swr-retry', options, load)).toBe('v1');
		expect(calls).toBe(2);
		await wait();
		// Within the retry window the stale value is served without a new load.
		expect(await cached('cache:test:swr-retry', options, load)).toBe('v1');
		expect(await cached('cache:test:swr-retry', options, load)).toBe('v1');
		expect(calls).toBe(2);
		// After the window another refresh is attempted.
		await wait(70);
		expect(await cached('cache:test:swr-retry', options, load)).toBe('v1');
		expect(calls).toBe(3);
		await wait();
		// A successful refresh replaces the stale value and clears the backoff.
		fail = false;
		await wait(70);
		expect(await cached('cache:test:swr-retry', options, load)).toBe('v1');
		expect(calls).toBe(4);
		await wait();
		expect(await cached('cache:test:swr-retry', options, load)).toBe('v4');
		invalidate('cache:test:swr-retry');
	});

	test('keeps recently hit keys when evicting older entries', async () => {
		invalidate();
		let loads = 0;
		const load = async () => ++loads;
		const options = { ttlMs: 60_000 };
		for (let i = 0; i < 200; i++) await cached(`cache:test:lru:${i}`, options, load);
		// Touch key 0 so it becomes the most recently used entry.
		expect(await cached('cache:test:lru:0', options, load)).toBe(1);
		expect(loads).toBe(200);
		await cached('cache:test:lru:extra', options, load);
		expect(loads).toBe(201);
		// Key 0 survived; key 1 was the least recently used and got evicted.
		expect(await cached('cache:test:lru:0', options, load)).toBe(1);
		expect(loads).toBe(201);
		expect(await cached('cache:test:lru:1', options, load)).toBe(202);
		expect(loads).toBe(202);
		// Inserting key 1 evicted the next oldest (key 2) and kept the map capped.
		expect(await cached('cache:test:lru:2', options, load)).toBe(203);
		expect(loads).toBe(203);
		expect(await cached('cache:test:lru:0', options, load)).toBe(1);
		expect(loads).toBe(203);
		invalidate();
	});

	test('publicCache sets a shared cache window with a day of stale-while-revalidate', () => {
		expect(publicCache(300)).toEqual({
			'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=7200'
		});
	});
});
