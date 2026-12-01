import { afterAll, afterEach, describe, expect, test } from 'bun:test';
import { log, logEnabled, setLogLevel } from '#lib/server/core/errorLog.js';

const lines: string[] = [];
const originalLog = console.log;
const originalWarn = console.warn;
console.log = (...args: unknown[]) => lines.push(args.join(' '));
console.warn = (...args: unknown[]) => lines.push(args.join(' '));

afterEach(() => {
	lines.length = 0;
	delete process.env.LOG_LEVEL;
	setLogLevel();
});

afterAll(() => {
	console.log = originalLog;
	console.warn = originalWarn;
});

describe('log levels', () => {
	test('LOG_LEVEL picks the threshold', () => {
		process.env.LOG_LEVEL = 'debug';
		setLogLevel();
		expect(logEnabled('debug')).toBe(true);
		process.env.LOG_LEVEL = 'error';
		setLogLevel();
		expect(logEnabled('warn')).toBe(false);
		expect(logEnabled('error')).toBe(true);
	});

	test('disabled levels write nothing and never build their detail', () => {
		setLogLevel('warn');
		let built = false;
		log('debug', 'cache', 'miss x', () => {
			built = true;
			return {};
		});
		expect(built).toBe(false);
		expect(lines).toHaveLength(0);
	});

	test('enabled levels write one structured line', () => {
		setLogLevel('debug');
		log('debug', 'cache', 'hit x', () => ({ ageMs: 5 }));
		expect(lines).toHaveLength(1);
		expect(JSON.parse(lines[0])).toMatchObject({
			level: 'debug',
			context: 'cache',
			message: 'hit x',
			detail: { ageMs: 5 }
		});
	});

	test('an unknown LOG_LEVEL falls back to the default', () => {
		process.env.LOG_LEVEL = 'loud';
		setLogLevel();
		expect(logEnabled('error')).toBe(true);
		expect(logEnabled('debug')).toBe(false);
	});
});
