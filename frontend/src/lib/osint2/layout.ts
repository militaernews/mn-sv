/** A deterministic layout for the graph canvas.
 *
 * A small spring/repulsion simulation, seeded from a circle and run a fixed
 * number of steps: the same case always yields the same picture, so positions
 * only change when the analyst drags a node or the graph itself changes.
 * Analysts' own positions win over this in the UI. */
import type { OsintEdge, OsintEntity, Point } from './types.js';

export interface LayoutOptions {
	width?: number;
	height?: number;
	iterations?: number;
	/** Above this many nodes the simulation is skipped for a plain circle. */
	maxSimulated?: number;
}

const TAU = Math.PI * 2;

/** Circle positions, for huge graphs or as the starting point of the simulation. */
function circle(ids: string[], width: number, height: number): Map<string, Point> {
	const radius = Math.max(40, Math.min(width, height) / 2 - 80);
	const points = new Map<string, Point>();
	ids.forEach((id, index) => {
		const angle = (index / Math.max(1, ids.length)) * TAU - Math.PI / 2;
		points.set(id, {
			x: Math.round((width / 2 + Math.cos(angle) * radius) * 100) / 100,
			y: Math.round((height / 2 + Math.sin(angle) * radius) * 100) / 100
		});
	});
	return points;
}

export function layoutPositions(
	entities: OsintEntity[],
	edges: OsintEdge[],
	options: LayoutOptions = {}
): Record<string, Point> {
	const width = options.width ?? 960;
	const height = options.height ?? 620;
	const iterations = options.iterations ?? 140;
	const maxSimulated = options.maxSimulated ?? 180;
	const ids = entities.map((entity) => entity.id);
	if (ids.length === 0) return {};
	if (ids.length === 1) return { [ids[0]]: { x: width / 2, y: height / 2 } };
	if (ids.length > maxSimulated) return Object.fromEntries(circle(ids, width, height));

	const points = circle(ids, width, height);
	const known = new Set(ids);
	const links = edges
		.filter((edge) => known.has(edge.from) && known.has(edge.to))
		.map((edge) => [edge.from, edge.to] as const);
	const area = width * height;
	// Small graphs would otherwise be pushed to the border by their own
	// repulsion; the shorter side of the box is the real limit.
	const ideal = Math.min(Math.sqrt(area / ids.length), width / 4, height / 4);
	const margin = 50;

	for (let step = 0; step < iterations; step++) {
		const heat = 1 - step / iterations;
		const move = new Map(ids.map((id) => [id, { x: 0, y: 0 }]));

		// Every pair pushes apart; the force falls with the distance.
		for (let i = 0; i < ids.length; i++) {
			for (let j = i + 1; j < ids.length; j++) {
				const a = points.get(ids[i])!;
				const b = points.get(ids[j])!;
				let dx = a.x - b.x;
				let dy = a.y - b.y;
				let distance = Math.hypot(dx, dy);
				if (distance < 0.01) {
					dx = (i - j) * 0.1 || 0.1;
					dy = (j - i) * 0.1 || 0.1;
					distance = Math.hypot(dx, dy);
				}
				const force = (ideal * ideal) / distance;
				const fx = (dx / distance) * force;
				const fy = (dy / distance) * force;
				const ma = move.get(ids[i])!;
				const mb = move.get(ids[j])!;
				ma.x += fx;
				ma.y += fy;
				mb.x -= fx;
				mb.y -= fy;
			}
		}

		// Relations pull their ends together.
		for (const [from, to] of links) {
			const a = points.get(from)!;
			const b = points.get(to)!;
			const dx = a.x - b.x;
			const dy = a.y - b.y;
			const distance = Math.max(0.01, Math.hypot(dx, dy));
			const force = (distance * distance) / ideal;
			const fx = (dx / distance) * force;
			const fy = (dy / distance) * force;
			const ma = move.get(from)!;
			const mb = move.get(to)!;
			ma.x -= fx;
			ma.y -= fy;
			mb.x += fx;
			mb.y += fy;
		}

		// A weak pull to the middle keeps unconnected nodes on screen.
		for (const id of ids) {
			const point = points.get(id)!;
			const delta = move.get(id)!;
			delta.x += (width / 2 - point.x) * 0.02;
			delta.y += (height / 2 - point.y) * 0.02;
		}

		for (const id of ids) {
			const point = points.get(id)!;
			const delta = move.get(id)!;
			const length = Math.hypot(delta.x, delta.y) || 1;
			const capped = Math.min(length, 24 * heat);
			point.x = Math.min(width - margin, Math.max(margin, point.x + (delta.x / length) * capped));
			point.y = Math.min(height - margin, Math.max(margin, point.y + (delta.y / length) * capped));
		}
	}

	const result: Record<string, Point> = {};
	for (const [id, point] of points) {
		result[id] = { x: Math.round(point.x * 100) / 100, y: Math.round(point.y * 100) / 100 };
	}
	return result;
}
