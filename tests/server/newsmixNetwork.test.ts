import { describe, expect, test } from 'bun:test';
import { buildIndex } from '#lib/server/newsmix/channels.js';
import {
	buildNetworkView,
	influence,
	MAX_NODES,
	MIN_OUTSIDE_WEIGHT,
	reachFactors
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

	test('a citation from a bigger channel counts more', () => {
		// 1 cites 3, 2 cites 4; otherwise 3 and 4 are symmetric.
		const links = [
			{ from: 1, to: 3, weight: 1 },
			{ from: 2, to: 4, weight: 1 },
			{ from: 3, to: 5, weight: 1 },
			{ from: 4, to: 5, weight: 1 }
		];
		const ids = [1, 2, 3, 4, 5];
		const plain = influence(ids, links);
		expect(plain.get(3)).toBe(plain.get(4));
		const reach = new Map([
			[1, 4],
			[2, 1]
		]);
		const weighted = influence(ids, links, 0.85, 50, reach);
		expect(weighted.get(3)!).toBeGreaterThan(weighted.get(4)!);
	});

	test('reach factors are logarithmic, centred and default to the median', () => {
		const factors = reachFactors(
			new Map([
				[1, 1_000],
				[2, 100_000],
				[3, null]
			])
		);
		expect(factors.get(2)!).toBeGreaterThan(factors.get(1)!);
		// A 100x audience is nowhere near 100x the weight.
		expect(factors.get(2)! / factors.get(1)!).toBeLessThan(2);
		// Unknown audience sits at the neutral median, not at the bottom.
		expect(factors.get(3)).toBe(1);
	});
});

describe('buildNetworkView', () => {
	test('keeps public fields only and counts links', () => {
		const rows = [row(1, { reliability: 4 }), row(2), row(3, { isActive: false })];
		const graph: NetworkGraph = {
			channels: rows.filter((r) => r.isActive),
			edges: [
				{ citing_id: 1, cited_id: 2, weight: 3, forwards: 2, mentions: 1 },
				{ citing_id: 2, cited_id: 3, weight: MIN_OUTSIDE_WEIGHT },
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
		expect(view.totals).toEqual({
			channels: 2,
			links: 2,
			mentions: 1 + MIN_OUTSIDE_WEIGHT,
			forwards: 2
		});
		expect(view.nodes.map((n) => n.id).sort()).toEqual([1, 2, 3]);
		// Channel 3 is crawled but not in any feed: shown, and marked.
		expect(view.nodes.find((n) => n.id === 3)).toMatchObject({ inFeeds: false });
		expect(view.nodes.find((n) => n.id === 2)).toMatchObject({ inFeeds: true, avatar: null });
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

	test('a citation from a channel with more subscribers raises influence', () => {
		const rows = [row(1), row(2), row(3), row(4), row(5)];
		const graph: NetworkGraph = {
			channels: rows,
			edges: [
				{ citing_id: 1, cited_id: 3, weight: 1 },
				{ citing_id: 2, cited_id: 4, weight: 1 },
				{ citing_id: 3, cited_id: 5, weight: 1 },
				{ citing_id: 4, cited_id: 5, weight: 1 }
			],
			stats: [],
			signals: [
				{
					channelId: 1,
					posts: 20,
					corroborated: 5,
					sourced: 2,
					windowDays: 14,
					computedAt: 1,
					subscribers: 1_000,
					postsPerDay: 3,
					forwardShare: 0.4,
					lastPostAt: 1
				},
				{
					channelId: 2,
					posts: 20,
					corroborated: 5,
					sourced: 2,
					windowDays: 14,
					computedAt: 1,
					subscribers: 1_000_000,
					postsPerDay: 3,
					forwardShare: 0.4,
					lastPostAt: 1
				}
			]
		};
		const view = buildNetworkView(buildIndex(rows, graph));
		const byId = (id: number) => view.nodes.find((node) => node.id === id)!.influence;
		// 4 is cited by the million-subscriber channel, 3 by the 1k one.
		expect(byId(4)).toBeGreaterThan(byId(3));
	});

	test('caps the number of channels and leaves out unlinked ones', () => {
		const rows = Array.from({ length: MAX_NODES + 40 }, (_, i) => row(i + 1));
		// A chain 1→2→3→… through every channel but the last ten.
		const edges = rows
			.slice(0, -11)
			.map((r) => ({ citing_id: r.channelId, cited_id: r.channelId + 1, weight: 1 }));
		const graph: NetworkGraph = { channels: rows, edges, stats: [], signals: [] };
		const view = buildNetworkView(buildIndex(rows, graph));
		expect(view.nodes.length).toBeLessThanOrEqual(MAX_NODES);
		expect(view.nodes.length).toBeGreaterThan(MAX_NODES - 10);
		const ids = new Set(view.nodes.map((n) => n.id));
		expect(ids.has(MAX_NODES + 40)).toBe(false);
		for (const [from, to] of view.edges) expect(ids.has(from) && ids.has(to)).toBe(true);
	});

	test('outside sources need enough links with feed sources', () => {
		const rows = [row(1), row(2), row(3, { isActive: false }), row(4, { isActive: false })];
		const graph: NetworkGraph = {
			channels: rows.slice(0, 2),
			edges: [
				{ citing_id: 1, cited_id: 2, weight: 2 },
				{ citing_id: 1, cited_id: 3, weight: MIN_OUTSIDE_WEIGHT - 1 },
				{ citing_id: 4, cited_id: 2, weight: MIN_OUTSIDE_WEIGHT }
			],
			stats: [],
			signals: []
		};
		const ids = buildNetworkView(buildIndex(rows, graph)).nodes.map((n) => n.id);
		expect(ids.sort()).toEqual([1, 2, 4]);
	});

	test('forward routes put the Newsmix channels into the graph', () => {
		const rows = [row(1), row(2), row(5, { isActive: false, username: 'newsmix_ukraine' })];
		const graph: NetworkGraph = {
			channels: rows,
			edges: [{ citing_id: 1, cited_id: 2, weight: 2 }],
			routes: [
				{ fromId: 1, toId: 5, forwards: 400 },
				{ fromId: 2, toId: 5, forwards: 40 },
				// Nothing to draw for an empty route or an unknown channel.
				{ fromId: 2, toId: 5, forwards: 0 },
				{ fromId: 2, toId: 99, forwards: 7 }
			],
			stats: [],
			signals: []
		};
		const view = buildNetworkView(buildIndex(rows, graph));
		expect(view.nodes.map((n) => n.id)).toContain(5);
		expect(view.edges).toContainEqual([1, 5, 1, 400]);
		expect(view.edges).toContainEqual([2, 5, 1, 40]);
		expect(view.edges).toHaveLength(3);
		const hub = view.nodes.find((n) => n.id === 5)!;
		expect(hub.cited).toBe(2);
		// The Newsmix channel is a destination, so it counts as part of the feeds.
		expect(hub.inFeeds).toBe(true);
		expect(view.totals).toEqual({ channels: 3, links: 4, mentions: 2, forwards: 447 });
	});

	test('a route says nothing about who is cited', () => {
		const rows = [row(1), row(2), row(3), row(5, { isActive: false, username: 'newsmix_ukraine' })];
		const graph: NetworkGraph = {
			channels: rows,
			edges: [
				{ citing_id: 1, cited_id: 2, weight: 2 },
				{ citing_id: 3, cited_id: 2, weight: 1 },
				// A source can also mention one of our channels itself.
				{ citing_id: 1, cited_id: 5, weight: 3 }
			],
			routes: [1, 2, 3].map((fromId) => ({ fromId, toId: 5, forwards: 400 })),
			stats: [],
			signals: []
		};
		const view = buildNetworkView(buildIndex(rows, graph));
		expect(view.hubs).toEqual([5]);
		// The routes come first, then the citations.
		expect(view.routes).toBe(3);
		expect(view.edges.slice(0, 3).every((edge) => edge[1] === 5)).toBe(true);
		expect(view.edges[3]).toEqual([1, 5, 3, 0]);
		const of = new Map(view.nodes.map((n) => [n.id, n]));
		// Channel 2 is cited by two others; our own channel is fed by three, one of them twice.
		expect(of.get(2)!.influence).toBe(100);
		expect(of.get(2)!.citedBy).toBe(2);
		expect(of.get(5)!.citedBy).toBe(3);
		expect(of.get(1)!.citing).toBe(5);
		expect(of.get(2)!.citing).toBe(0);
		// Our channels belong to no community.
		expect(of.get(5)!.community).toBe(-1);
	});

	test('keeps the Newsmix channels when the edge cap is full', () => {
		// More citation links than MAX_EDGES, all heavier than a route.
		const sources = Array.from({ length: 40 }, (_, i) => row(i + 1));
		const rows = [...sources, row(999, { isActive: false, username: 'newsmix_ukraine' })];
		const edges = sources.flatMap((a) =>
			sources
				.filter((b) => b.channelId !== a.channelId)
				.map((b) => ({ citing_id: a.channelId, cited_id: b.channelId, weight: 2 }))
		);
		const graph: NetworkGraph = {
			channels: rows,
			edges,
			routes: [{ fromId: 1, toId: 999, forwards: 10 }],
			stats: [],
			signals: []
		};
		const view = buildNetworkView(buildIndex(rows, graph));
		expect(edges.length).toBeGreaterThan(900);
		expect(view.nodes.map((n) => n.id)).toContain(999);
		expect(view.edges).toContainEqual([1, 999, 1, 10]);
	});

	test('link-only channels appear untracked', () => {
		const rows = [row(1), row(2, { isActive: false, tracked: false })];
		const graph: NetworkGraph = {
			channels: rows,
			edges: [{ citing_id: 1, cited_id: 2, weight: 6 }],
			stats: [],
			signals: []
		};
		const view = buildNetworkView(buildIndex(rows, graph));
		const node = view.nodes.find((n) => n.id === 2)!;
		expect(node.tracked).toBe(false);
		expect(node.inFeeds).toBe(false);
		// Only the tracked channel counts as active.
		expect(view.totals.channels).toBe(1);
	});

	test('groups channels that link a lot into communities with outlines', () => {
		const rows = Array.from({ length: 8 }, (_, i) => row(i + 1));
		const edges = [];
		for (const base of [0, 4])
			for (let a = 1; a <= 4; a++)
				for (let b = 1; b <= 4; b++)
					if (a !== b) edges.push({ citing_id: base + a, cited_id: base + b, weight: 6 });
		edges.push({ citing_id: 1, cited_id: 5, weight: 1 });
		const graph: NetworkGraph = { channels: rows, edges, stats: [], signals: [] };
		const view = buildNetworkView(buildIndex(rows, graph));
		expect(view.communities).toHaveLength(2);
		const of = new Map(view.nodes.map((n) => [n.id, n.community]));
		expect(new Set([1, 2, 3, 4].map((id) => of.get(id))).size).toBe(1);
		expect(of.get(1)).not.toBe(of.get(5));
		for (const community of view.communities) {
			expect(community.size).toBe(4);
			expect(community.internal).toBe(12 * 6);
			expect(community.path).toMatch(/^M.*Z$/);
			expect(of.get(community.lead)).toBe(community.id);
		}
		for (const node of view.nodes) {
			expect(node.x).toBeGreaterThan(0);
			expect(node.x).toBeLessThan(view.bounds.w);
			expect(node.y).toBeLessThan(view.bounds.h);
		}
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
