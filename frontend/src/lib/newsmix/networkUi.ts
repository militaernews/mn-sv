/** Pure helpers for the network explorer: link curves, partner lists,
 * community summaries, label placement and arrow-key navigation. */

import type { NetworkCommunity, NetworkEdge, NetworkNode } from './types.js';

/** Community colour slots (CSS custom properties set by the explorer). */
export const COMMUNITY_SLOTS = 8;

/** Colour of community `index`; past the palette (and for loose channels) a neutral one. */
export function communityColor(index: number): string {
	return index >= 0 && index < COMMUNITY_SLOTS ? `var(--nm-c${index + 1})` : 'var(--nm-other)';
}

interface Circle {
	x: number;
	y: number;
	r: number;
}

/** A gently curved link from the edge of `from` to the edge of `to`, leaving
 * `gap` before the target for the arrowhead. Links in both directions bend to
 * opposite sides, so they never sit on top of each other. Empty when the
 * circles touch. */
export function linkPath(from: Circle, to: Circle, gap = 0): string {
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	const length = Math.hypot(dx, dy);
	if (length <= from.r + to.r + gap + 1) return '';
	const bend = 0.18;
	// Control point: off the midpoint, perpendicular to the line.
	const cx = (from.x + to.x) / 2 - dy * bend;
	const cy = (from.y + to.y) / 2 + dx * bend;
	const towards = (point: Circle, distance: number) => {
		const vx = cx - point.x;
		const vy = cy - point.y;
		const d = Math.hypot(vx, vy) || 1;
		return { x: point.x + (vx / d) * distance, y: point.y + (vy / d) * distance };
	};
	const start = towards(from, from.r);
	const end = towards(to, to.r + gap);
	const f = (value: number) => Math.round(value * 10) / 10;
	return `M${f(start.x)} ${f(start.y)}Q${f(cx)} ${f(cy)} ${f(end.x)} ${f(end.y)}`;
}

export interface Partner {
	id: number;
	weight: number;
	forwards: number;
	mentions: number;
}

/** Who links to `id` and whom it links to, strongest first. */
export function partners(edges: NetworkEdge[], id: number) {
	const incoming: Partner[] = [];
	const outgoing: Partner[] = [];
	for (const [from, to, weight, forwards] of edges) {
		const entry = { weight, forwards, mentions: Math.max(0, weight - forwards) };
		if (to === id && from !== id) incoming.push({ id: from, ...entry });
		if (from === id && to !== id) outgoing.push({ id: to, ...entry });
	}
	const order = (a: Partner, b: Partner) => b.weight - a.weight || a.id - b.id;
	return { incoming: incoming.sort(order), outgoing: outgoing.sort(order) };
}

export interface CommunitySummary {
	/** Community index, or -1 for the loosely linked channels. */
	id: number;
	lead: NetworkNode | null;
	/** Members, most influential first. */
	members: NetworkNode[];
	internal: number;
	/** Most common regions and languages, most frequent first. */
	regions: { value: string; count: number }[];
	languages: { value: string; count: number }[];
	/** Other communities this one links with most. */
	linkedWith: { id: number; weight: number }[];
	outsideFeeds: number;
}

const top = (values: (string | null)[], limit: number) => {
	const counts = new Map<string, number>();
	for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
	return [...counts.entries()]
		.map(([value, count]) => ({ value, count }))
		.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
		.slice(0, limit);
};

/** One summary per community in order, then the loosely linked channels (if any). */
export function summarise(
	nodes: NetworkNode[],
	edges: NetworkEdge[],
	communities: NetworkCommunity[]
): CommunitySummary[] {
	const byId = new Map(nodes.map((node) => [node.id, node]));
	const between = new Map<number, Map<number, number>>();
	for (const [from, to, weight] of edges) {
		const a = byId.get(from)?.community ?? -1;
		const b = byId.get(to)?.community ?? -1;
		if (a === b || a < 0 || b < 0) continue;
		for (const [x, y] of [
			[a, b],
			[b, a]
		]) {
			if (!between.has(x)) between.set(x, new Map());
			between.get(x)!.set(y, (between.get(x)!.get(y) ?? 0) + weight);
		}
	}
	const build = (id: number, members: NetworkNode[], internal: number, lead: number | null) => ({
		id,
		lead: lead == null ? null : (byId.get(lead) ?? null),
		members: members.toSorted((a, b) => b.influence - a.influence || a.id - b.id),
		internal,
		// A channel filed under several countries counts for each of them.
		regions: top(
			members.flatMap((node) => node.regions ?? (node.region ? [node.region] : [])),
			3
		),
		languages: top(
			members.map((node) => node.language),
			2
		),
		linkedWith: [...(between.get(id)?.entries() ?? [])]
			.map(([other, weight]) => ({ id: other, weight }))
			.sort((a, b) => b.weight - a.weight || a.id - b.id)
			.slice(0, 3),
		outsideFeeds: members.filter((node) => !node.inFeeds).length
	});
	const result: CommunitySummary[] = communities.map((community) =>
		build(
			community.id,
			nodes.filter((node) => node.community === community.id),
			community.internal,
			community.lead
		)
	);
	const loose = nodes.filter((node) => node.community < 0);
	if (loose.length) result.push(build(-1, loose, 0, null));
	return result;
}

export interface Box {
	/** The middle, in screen pixels. */
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface LabelBox extends Box {
	id: number;
	/** Where else it may stand, best first. */
	or?: { x: number; y: number }[];
}

/** Greedy label placement: labels come in the given (priority) order, and one that would
 * overlap an earlier one or something `taken` moves to its next place or is left out.
 * Returns the kept ids with the place each got: 0 for its own, 1 for the first other one. */
export function placeLabels(
	boxes: LabelBox[],
	padding = 2,
	taken: readonly Box[] = []
): Map<number, number> {
	const kept: Box[] = [...taken];
	const places = new Map<number, number>();
	for (const { id, x, y, width, height, or = [] } of boxes) {
		const free = [{ x, y }, ...or].findIndex(
			(spot) =>
				!kept.some(
					(other) =>
						Math.abs(other.x - spot.x) * 2 < other.width + width + padding * 2 &&
						Math.abs(other.y - spot.y) * 2 < other.height + height + padding * 2
				)
		);
		if (free < 0) continue;
		kept.push({ ...(free ? or[free - 1] : { x, y }), width, height });
		places.set(id, free);
	}
	return places;
}

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Rect {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

/** The candidate to move focus to with an arrow key, judged from the live
 * geometry: edge-based direction test, aligned candidates first, then a
 * weighted fallback. Null when nothing lies in that direction. */
export function pickInDirection<T>(
	current: Rect,
	candidates: { item: T; rect: Rect }[],
	direction: Direction,
	tolerance = 1
): T | null {
	const horizontal = direction === 'left' || direction === 'right';
	const centre = (rect: Rect) =>
		horizontal ? (rect.top + rect.bottom) / 2 : (rect.left + rect.right) / 2;
	const gapOf = (rect: Rect) => {
		switch (direction) {
			case 'right':
				return rect.left - current.right;
			case 'left':
				return current.left - rect.right;
			case 'down':
				return rect.top - current.bottom;
			case 'up':
				return current.top - rect.bottom;
		}
	};
	const overlaps = (rect: Rect) =>
		horizontal
			? rect.top < current.bottom && rect.bottom > current.top
			: rect.left < current.right && rect.right > current.left;
	const inDirection = candidates
		.map((candidate) => ({
			...candidate,
			gap: gapOf(candidate.rect),
			offset: Math.abs(centre(candidate.rect) - centre(current))
		}))
		.filter((candidate) => candidate.gap >= -tolerance);
	if (!inDirection.length) return null;
	const aligned = inDirection.filter((candidate) => overlaps(candidate.rect));
	if (aligned.length) {
		aligned.sort((a, b) => a.gap - b.gap || a.offset - b.offset);
		return aligned[0].item;
	}
	inDirection.sort((a, b) => a.gap + 2 * a.offset - (b.gap + 2 * b.offset));
	return inDirection[0].item;
}

/** Thresholds for the minimum link weight filter, up to the largest weight. */
export function weightSteps(max: number): number[] {
	const steps = [1, 2, 3, 5, 10, 20, 50, 100, 200, 500, 1000];
	const result = steps.filter((step) => step <= Math.max(1, max));
	return result.length ? result : [1];
}

/** The channel's two initials (or one), for bubbles without an avatar. */
export function initials(name: string): string {
	const words = name
		.replace(/[^\p{L}\p{N}\s]/gu, ' ')
		.split(/\s+/)
		.filter(Boolean);
	if (!words.length) return '#';
	const letters = words.length > 1 ? [words[0], words[1]] : [words[0]];
	return letters
		.map((word) => [...word][0])
		.join('')
		.toUpperCase();
}
