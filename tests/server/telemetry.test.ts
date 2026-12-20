import { describe, expect, test } from 'bun:test';
import { completeTelemetry } from '#lib/server/data/dataApi.js';

describe('completeTelemetry', () => {
	test('fills the fields an older data API does not send', () => {
		// The shape a backend from before byUid/mcp existed answered with.
		const old = { total: 3, uniqueUsers: 2, byKind: [['login', 2]] } as never;
		const row = completeTelemetry(old, 3);
		expect(row.total).toBe(3);
		expect(row.uniqueUsers).toBe(2);
		expect(row.byKind).toEqual([['login', 2]]);
		// The page reads every list, so each one must be an array.
		expect(row.byUid).toEqual([]);
		expect(row.byRole).toEqual([]);
		expect(row.byTarget).toEqual([]);
		expect(row.recent).toEqual([]);
		expect(row.series).toHaveLength(3);
	});

	test('keeps a complete answer as it is', () => {
		const complete = {
			total: 10,
			uniqueUsers: 4,
			series: [{ date: '2026-12-20', count: 10, users: 4 }],
			byKind: [['app_open', 10]] as [string, number][],
			byRole: [['admin', 10]] as [string, number][],
			byTarget: [['/geo', 5]] as [string, number][],
			byUid: [{ uid: 7, role: 'admin', count: 10 }],
			recent: [{ at: 1, uid: 7, role: 'admin', kind: 'app_open', target: '/geo', detail: {} }]
		};
		expect(completeTelemetry(complete, 14)).toEqual(complete);
	});

	test('an empty or broken answer becomes an empty window', () => {
		for (const value of [null, undefined, {} as never]) {
			const row = completeTelemetry(value, 2);
			expect(row.total).toBe(0);
			expect(row.byUid).toEqual([]);
			expect(row.series).toHaveLength(2);
		}
	});
});
