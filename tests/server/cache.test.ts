import { describe, expect, test } from 'bun:test';
import { cached, invalidate } from '#lib/server/core/cache.js';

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
});
