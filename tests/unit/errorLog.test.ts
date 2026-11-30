import { afterAll, afterEach, describe, expect, test } from 'bun:test';
import { logError } from '../../frontend/src/lib/server/core/errorLog.js';

const lines: string[] = [];
const original = console.error;
console.error = (...args: unknown[]) => lines.push(args.join(' '));

afterEach(() => {
	lines.length = 0;
});

afterAll(() => {
	console.error = original;
});

describe('centralised error log', () => {
	test('writes one structured JSON line with context', () => {
		const id = logError('health check', new Error('boom'), { requestId: 'abc', status: 503 });
		expect(id).toBe('abc');
		expect(lines).toHaveLength(1);
		const entry = JSON.parse(lines[0]);
		expect(entry).toMatchObject({
			level: 'error',
			service: 'mn-sv',
			requestId: 'abc',
			context: 'health check',
			errorType: 'Error',
			message: 'boom',
			status: 503
		});
	});

	test('collapses repeats of the same error in one request', () => {
		logError('load', new Error('same'), { requestId: 'r1' });
		logError('load', new Error('same'), { requestId: 'r1' });
		logError('load', new Error('same'), { requestId: 'r2' });
		expect(lines).toHaveLength(2);
	});

	test('includes extra detail for request failures', () => {
		logError('request failed', new Error('x'), {
			requestId: 'r',
			detail: { route: '/viz', plan: 'pro' }
		});
		expect(JSON.parse(lines[0]).detail).toEqual({ route: '/viz', plan: 'pro' });
	});
});
