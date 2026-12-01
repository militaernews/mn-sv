import { describe, expect, test } from 'bun:test';
import { buildIndex } from '#lib/server/newsmix/channels.js';
import {
	buildNetworkView,
	influence,
	layout,
	MAX_NODES,
	SIZE
} from '#lib/server/newsmix/networkView.js';
import { MIN_POSTS_FOR_RATES, rates, score, scoreColor } from '#lib/newsmix/reliability.js';
import type { NetworkGraph, SourceRow } from '#lib/server/newsmix/newsmixApi.js';

const row = (channelId: number, extra: Partial<SourceRow> = {}) =>
	({
		channelId,
		channelName: `Channel ${channelId}`,
		displayName: null,
		username: `c${channelId}`,
		bias: '🇺🇦',
		language: 'English',
		rating: 7,
		isActive: true,
		...extra
	}) as SourceRow;

describe('influence', () => {
	test('a channel cited by many ranks highest; scaled to 0–100', () => {
		const links = [
			{ from: 1, to: 3, weight: 1 },
			{ from: 2, to: 3, weight: 1 },
			{ from: 4, to: 3, weight: 1 },
			{ from: 3, to: 1, weight: 1 }
		];
		const rank = influence([1, 2, 3, 4], links);
		expect(rank.get(3)).toBe(100);
		expect(rank.get(1)!).toBeGreaterThan(rank.get(2)!);
		expect(Math.min(...rank.values())).toBe(0);
	});

	test('empty input gives an empty map', () => {
		expect(influence([], []).size).toBe(0);
	});
});

describe('layout', () => {
	const nodes = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, group: i < 15 ? 'a' : 'b' }));
	const links = [
		{ from: 1, to: 2, weight: 5 },
		{ from: 16, to: 17, weight: 5 }
	];

	test('is deterministic and stays on the canvas', () => {
		const first = layout(nodes, links);
		const second = layout(nodes, links);
		expect([...first.entries()]).toEqual([...second.entries()]);
		for (const { x, y } of first.values()) {
			expect(x).toBeGreaterThanOrEqual(0);
			expect(x).toBeLessThanOrEqual(SIZE);
			expect(y).toBeGreaterThanOrEqual(0);
			expect(y).toBeLessThanOrEqual(SIZE);
		}
	});

	test('keeps a region together', () => {
		const positions = layout(nodes, links);
		const centre = (group: string) => {
			const points = nodes.filter((n) => n.group === group).map((n) => positions.get(n.id)!);
			return {
				x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
				y: points.reduce((sum, p) => sum + p.y, 0) / points.length
			};
		};
		const a = centre('a');
		const b = centre('b');
		const spread = (group: string, c: { x: number; y: number }) => {
			const points = nodes.filter((n) => n.group === group).map((n) => positions.get(n.id)!);
			return points.reduce((sum, p) => sum + Math.hypot(p.x - c.x, p.y - c.y), 0) / points.length;
		};
		expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(spread('a', a));
	});
});

describe('buildNetworkView', () => {
	test('keeps public fields only and counts links', () => {
		const rows = [row(1, { reliability: 4 }), row(2), row(3, { isActive: false })];
		const graph: NetworkGraph = {
			channels: rows.filter((r) => r.isActive),
			edges: [
				{ citing_id: 1, cited_id: 2, weight: 3, forwards: 2, mentions: 1 },
				{ citing_id: 2, cited_id: 3, weight: 1 },
				{ citing_id: 2, cited_id: 2, weight: 9 }
			],
			stats: [{ channel_id: 1, posts: 50 }],
			signals: [
				{
					channelId: 1,
					posts: 20,
					corroborated: 5,
					sourced: 2,
					windowDays: 14,
					computedAt: 1,
					subscribers: 500,
					postsPerDay: 3,
					forwardShare: 0.4,
					lastPostAt: 1
				}
			]
		};
		const view = buildNetworkView(buildIndex(rows, graph));
		expect(view.totals).toEqual({ channels: 2, links: 2, mentions: 2, forwards: 2 });
		expect(view.nodes.map((n) => n.id).sort()).toEqual([1, 2, 3]);
		const one = view.nodes.find((n) => n.id === 1)!;
		expect(one).toMatchObject({
			citing: 3,
			cited: 0,
			reliability: 4,
			corroborated: 25,
			original: 60,
			subscribers: 500,
			posts: 50
		});
		expect(one).not.toHaveProperty('rating');
		expect(view.nodes.find((n) => n.id === 2)!.corroborated).toBeNull();
		expect(view.edges).toContainEqual([1, 2, 3, 2]);
		expect(view.edges.some(([from, to]) => from === to)).toBe(false);
	});

	test('caps the number of channels', () => {
		const rows = Array.from({ length: MAX_NODES + 40 }, (_, i) => row(i + 1));
		const graph: NetworkGraph = { channels: rows, edges: [], stats: [], signals: [] };
		expect(buildNetworkView(buildIndex(rows, graph)).nodes).toHaveLength(MAX_NODES);
	});
});

describe('reliability', () => {
	test('score accepts 1–5 only', () => {
		expect(score(3)).toBe(3);
		expect(score('5')).toBe(5);
		for (const value of [0, 6, 2.5, '', null, undefined, 'x']) expect(score(value)).toBeNull();
	});

	test('rates need enough posts', () => {
		const base = { corroborated: 3, sourced: 1, windowDays: 14, computedAt: 0 };
		expect(rates({ ...base, posts: MIN_POSTS_FOR_RATES - 1 })).toBeNull();
		expect(rates({ ...base, posts: 12 })).toMatchObject({ corroborated: 25, sourced: 8 });
		expect(rates(null)).toBeNull();
		// The crawler's profile counts even without enough posts for the rates.
		expect(rates({ ...base, posts: 0, forwardShare: 0.25, subscribers: 10 })).toMatchObject({
			corroborated: null,
			original: 75,
			subscribers: 10
		});
	});

	test('colours run from red to blue through grey', () => {
		expect(scoreColor(1)).not.toBe(scoreColor(5));
		expect(scoreColor(null)).toBe('transparent');
	});
});
