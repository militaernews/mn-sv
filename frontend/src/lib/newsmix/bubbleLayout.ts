/** Bubble layout for the Newsmix network: every channel is a circle, channels
 * of one community are packed together, strongly linked channels sit close and
 * no two circles overlap. Deterministic and pure, so the server lays the graph
 * out once and every viewer gets the same picture. */

import type { WeightedLink } from './communities.js';

/** Smallest and largest bubble radius, in layout units. */
export const MIN_RADIUS = 6;
export const MAX_RADIUS = 36;
/** Free space kept between two bubbles. */
export const GAP = 3;

/** Radius for `value` on a square-root scale (area ∝ value). */
export function bubbleRadius(value: number | null | undefined, max: number): number {
	if (!value || value <= 0 || !(max > 0)) return MIN_RADIUS;
	return MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * Math.sqrt(Math.min(1, value / max));
}

export interface Bubble {
	id: number;
	r: number;
	/** Community index, or -1 for loosely linked channels. */
	community: number;
}

export interface Point {
	x: number;
	y: number;
}

/** A stable pseudo-random number in [0, 1) for `seed`. */
function noise(seed: number): number {
	const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
	return x - Math.floor(x);
}

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

interface Group {
	key: number;
	members: number[];
	radius: number;
	x: number;
	y: number;
	vx: number;
	vy: number;
}

/** Place communities as big circles first: strongly linked communities attract,
 * none overlap. Returns their centres. */
function placeGroups(groups: Group[], between: Map<string, number>, rounds = 300) {
	const k = groups.length;
	groups.forEach((group, i) => {
		const distance = Math.sqrt(i) * 60;
		group.x = Math.cos(i * GOLDEN) * distance;
		group.y = Math.sin(i * GOLDEN) * distance;
	});
	if (k < 2) return;
	const maxBetween = Math.max(1, ...between.values());
	for (let round = 0; round < rounds; round++) {
		const alpha = 1 - round / rounds;
		for (const group of groups) {
			group.vx -= group.x * 0.02 * alpha;
			group.vy -= group.y * 0.02 * alpha;
		}
		for (let i = 0; i < k; i++) {
			for (let j = i + 1; j < k; j++) {
				const a = groups[i];
				const b = groups[j];
				const weight = between.get(`${a.key}:${b.key}`) ?? 0;
				if (!weight) continue;
				const dx = b.x - a.x;
				const dy = b.y - a.y;
				const distance = Math.hypot(dx, dy) || 1;
				const pull = 0.03 * Math.sqrt(weight / maxBetween) * alpha;
				const target = a.radius + b.radius + GAP * 6;
				const force = ((distance - target) / distance) * pull;
				a.vx += dx * force;
				a.vy += dy * force;
				b.vx -= dx * force;
				b.vy -= dy * force;
			}
		}
		for (const group of groups) {
			group.x += group.vx;
			group.y += group.vy;
			group.vx *= 0.6;
			group.vy *= 0.6;
		}
		separate(groups, (group) => group.radius + GAP * 6, 2);
	}
}

/** Push overlapping circles apart; smaller circles move more. */
function separate<T extends { x: number; y: number }>(
	items: T[],
	radius: (item: T) => number,
	passes: number
): number {
	let worst = 0;
	for (let pass = 0; pass < passes; pass++) {
		worst = 0;
		for (let i = 0; i < items.length; i++) {
			for (let j = i + 1; j < items.length; j++) {
				const a = items[i];
				const b = items[j];
				const ra = radius(a);
				const rb = radius(b);
				const min = ra + rb;
				const dx = b.x - a.x;
				const dy = b.y - a.y;
				const distance = Math.hypot(dx, dy);
				if (distance >= min) continue;
				let ux = dx / distance;
				let uy = dy / distance;
				if (distance < 1e-6) {
					// Exactly on top of each other: split in a stable direction.
					const angle = noise(i * 131 + j) * Math.PI * 2;
					ux = Math.cos(angle);
					uy = Math.sin(angle);
				}
				const overlap = min - distance;
				worst = Math.max(worst, overlap);
				// The smaller circle moves more.
				const share = (rb * rb) / (ra * ra + rb * rb);
				a.x -= ux * overlap * share;
				a.y -= uy * overlap * share;
				b.x += ux * overlap * (1 - share);
				b.y += uy * overlap * (1 - share);
			}
		}
		if (worst < 1e-3) break;
	}
	return worst;
}

export interface BubbleLayout {
	positions: Map<number, Point>;
	/** Bounding box of all bubbles plus a margin. */
	bounds: { x: number; y: number; w: number; h: number };
}

/** Pack `bubbles` so communities form tight clusters and linked channels sit
 * close, with no two bubbles overlapping. */
export function packBubbles(
	bubbles: Bubble[],
	links: WeightedLink[],
	{ rounds = 320, margin = 24 } = {}
): BubbleLayout {
	const nodes = [...bubbles]
		.sort((a, b) => a.id - b.id)
		.map((bubble) => ({ ...bubble, x: 0, y: 0, vx: 0, vy: 0 }));
	const positions = new Map<number, Point>();
	if (!nodes.length) return { positions, bounds: { x: 0, y: 0, w: 0, h: 0 } };
	const index = new Map(nodes.map((node, i) => [node.id, i]));

	// Undirected, merged links between laid-out nodes.
	const merged = new Map<string, { a: number; b: number; w: number }>();
	for (const link of links) {
		const a = index.get(link.from);
		const b = index.get(link.to);
		if (a === undefined || b === undefined || a === b || !(link.weight > 0)) continue;
		const key = a < b ? `${a}:${b}` : `${b}:${a}`;
		const entry = merged.get(key) ?? { a: Math.min(a, b), b: Math.max(a, b), w: 0 };
		entry.w += link.weight;
		merged.set(key, entry);
	}
	const pairs = [...merged.values()];
	const maxWeight = Math.max(1, ...pairs.map((pair) => pair.w));

	// Communities (loose channels form one outer group), biggest first.
	const byKey = new Map<number, Group>();
	nodes.forEach((node, i) => {
		const key = node.community >= 0 ? node.community : Number.MAX_SAFE_INTEGER;
		if (!byKey.has(key)) byKey.set(key, { key, members: [], radius: 0, x: 0, y: 0, vx: 0, vy: 0 });
		byKey.get(key)!.members.push(i);
	});
	const groups = [...byKey.values()].sort((a, b) => a.key - b.key);
	for (const group of groups) {
		const area = group.members.reduce((sum, i) => sum + (nodes[i].r + GAP) ** 2, 0);
		group.radius = Math.sqrt(area) * 1.2;
	}
	const groupOf = new Map<number, Group>();
	for (const group of groups) for (const i of group.members) groupOf.set(i, group);
	const between = new Map<string, number>();
	for (const { a, b, w } of pairs) {
		const ga = groupOf.get(a)!;
		const gb = groupOf.get(b)!;
		if (ga === gb) continue;
		const key = ga.key < gb.key ? `${ga.key}:${gb.key}` : `${gb.key}:${ga.key}`;
		between.set(key, (between.get(key) ?? 0) + w);
	}
	placeGroups(groups, between);

	// Seed members on a sunflower spiral inside their community, biggest in the middle.
	for (const group of groups) {
		const members = [...group.members].sort((a, b) => nodes[b].r - nodes[a].r || a - b);
		const step = group.radius / Math.sqrt(members.length + 1);
		members.forEach((i, rank) => {
			const distance = Math.sqrt(rank) * step * 0.9;
			const angle = rank * GOLDEN + noise(nodes[i].id) * 0.3;
			nodes[i].x = group.x + Math.cos(angle) * distance;
			nodes[i].y = group.y + Math.sin(angle) * distance;
		});
	}

	for (let round = 0; round < rounds; round++) {
		const alpha = Math.max(0.02, 1 - round / rounds);
		// Pull towards the community's current centre.
		for (const group of groups) {
			let cx = 0;
			let cy = 0;
			for (const i of group.members) {
				cx += nodes[i].x;
				cy += nodes[i].y;
			}
			cx /= group.members.length;
			cy /= group.members.length;
			const loose = group.key === Number.MAX_SAFE_INTEGER;
			const strength = (loose ? 0.02 : 0.08) * alpha;
			for (const i of group.members) {
				nodes[i].vx += (cx - nodes[i].x) * strength;
				nodes[i].vy += (cy - nodes[i].y) * strength;
			}
			// Keep the community near its planned place.
			for (const i of group.members) {
				nodes[i].vx += (group.x - cx) * 0.05 * alpha;
				nodes[i].vy += (group.y - cy) * 0.05 * alpha;
			}
		}
		// Links: stronger links pull closer; links across communities pull gently.
		for (const { a, b, w } of pairs) {
			const na = nodes[a];
			const nb = nodes[b];
			const dx = nb.x - na.x;
			const dy = nb.y - na.y;
			const distance = Math.hypot(dx, dy) || 1;
			const share = Math.sqrt(w / maxWeight);
			const same = na.community >= 0 && na.community === nb.community;
			const target = na.r + nb.r + GAP + (1 - share) * 30;
			const strength = (same ? 0.04 + 0.2 * share : 0.004 + 0.02 * share) * alpha;
			const force = ((distance - target) / distance) * strength;
			na.vx += dx * force;
			na.vy += dy * force;
			nb.vx -= dx * force;
			nb.vy -= dy * force;
		}
		for (const node of nodes) {
			node.x += node.vx;
			node.y += node.vy;
			node.vx *= 0.55;
			node.vy *= 0.55;
		}
		// Bubbles of other communities keep a wider berth, so clusters stay apart.
		separate(nodes, (node) => node.r + GAP / 2, 1);
		if (round % 4 === 0) separateCommunities(nodes);
	}
	// Final clean-up: no overlaps at all.
	separate(nodes, (node) => node.r + GAP / 2, 200);

	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	for (const node of nodes) {
		minX = Math.min(minX, node.x - node.r);
		minY = Math.min(minY, node.y - node.r);
		maxX = Math.max(maxX, node.x + node.r);
		maxY = Math.max(maxY, node.y + node.r);
	}
	for (const node of nodes) {
		positions.set(node.id, {
			x: round1(node.x - minX + margin),
			y: round1(node.y - minY + margin)
		});
	}
	return {
		positions,
		bounds: {
			x: 0,
			y: 0,
			w: Math.ceil(maxX - minX + margin * 2),
			h: Math.ceil(maxY - minY + margin * 2)
		}
	};
}

/** Extra spacing between bubbles of different communities. */
function separateCommunities(
	nodes: { x: number; y: number; r: number; community: number }[],
	spacing = GAP * 8
) {
	for (let i = 0; i < nodes.length; i++) {
		for (let j = i + 1; j < nodes.length; j++) {
			const a = nodes[i];
			const b = nodes[j];
			if (a.community === b.community) continue;
			const min = a.r + b.r + spacing;
			const dx = b.x - a.x;
			const dy = b.y - a.y;
			const distance = Math.hypot(dx, dy);
			if (distance >= min || distance < 1e-6) continue;
			const push = ((min - distance) / distance) * 0.25;
			a.x -= dx * push;
			a.y -= dy * push;
			b.x += dx * push;
			b.y += dy * push;
		}
	}
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/** Convex hull (Andrew's monotone chain), counter-clockwise. */
export function convexHull(points: Point[]): Point[] {
	const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
	if (sorted.length < 3) return sorted;
	const cross = (o: Point, a: Point, b: Point) =>
		(a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
	const lower: Point[] = [];
	for (const point of sorted) {
		while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0)
			lower.pop();
		lower.push(point);
	}
	const upper: Point[] = [];
	for (const point of [...sorted].reverse()) {
		while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0)
			upper.pop();
		upper.push(point);
	}
	return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** A soft closed outline around `circles` (a smoothed convex hull with
 * `padding` around every circle), as an SVG path. Empty without circles. */
export function blobPath(circles: (Point & { r: number })[], padding = 10): string {
	if (!circles.length) return '';
	const points: Point[] = [];
	for (const circle of circles) {
		const r = circle.r + padding;
		for (let k = 0; k < 16; k++) {
			const angle = (k / 16) * Math.PI * 2;
			points.push({ x: circle.x + Math.cos(angle) * r, y: circle.y + Math.sin(angle) * r });
		}
	}
	const hull = convexHull(points);
	const n = hull.length;
	if (n < 3) return '';
	// Closed Catmull–Rom spline through the hull points, as cubic Béziers.
	const f = (value: number) => round1(value);
	let path = `M${f(hull[0].x)} ${f(hull[0].y)}`;
	for (let i = 0; i < n; i++) {
		const p0 = hull[(i - 1 + n) % n];
		const p1 = hull[i];
		const p2 = hull[(i + 1) % n];
		const p3 = hull[(i + 2) % n];
		const c1x = p1.x + (p2.x - p0.x) / 6;
		const c1y = p1.y + (p2.y - p0.y) / 6;
		const c2x = p2.x - (p3.x - p1.x) / 6;
		const c2y = p2.y - (p3.y - p1.y) / 6;
		path += `C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(p2.x)} ${f(p2.y)}`;
	}
	return `${path}Z`;
}
