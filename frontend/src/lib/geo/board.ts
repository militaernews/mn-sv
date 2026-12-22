/**
 * A drawn map as plain data: points, lines, arrows, areas and circles with their labels.
 * No browser needed; unit-tested in `tests/frontend/geoBoard.test.ts`.
 */
import { parsePoint, validPoint, wrapLng } from './coords.js';
import {
	boundsOf,
	destination,
	edgesAt,
	pathLength,
	polygonArea,
	ring,
	type Edges,
	type LngLat
} from './measure.js';

export const ITEM_KINDS = ['point', 'line', 'arrow', 'area', 'circle'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const SYMBOLS = [
	'dot',
	'ring',
	'burst',
	'flame',
	'bomb',
	'target',
	'swords',
	'tank',
	'truck',
	'drone',
	'rocket',
	'plane',
	'helicopter',
	'ship',
	'radar',
	'shield',
	'flag',
	'tent',
	'building',
	'factory',
	'power',
	'fuel',
	'bridge',
	'train',
	'hospital',
	'radiation',
	'camera',
	'question'
] as const;
export type SymbolId = (typeof SYMBOLS)[number];

/** Colours that stay apart on a satellite picture as well as on a light street map. */
export const COLOURS = [
	'#ffcc00',
	'#ff8a1f',
	'#dc2f27',
	'#ff5fd2',
	'#8a4df0',
	'#1f6ae8',
	'#19c8ec',
	'#27c46b',
	'#ffffff'
] as const;

export interface Item {
	id: string;
	kind: ItemKind;
	/** Longitude and latitude. Points and circles have exactly one. */
	points: LngLat[];
	/** Metres; only for circles. */
	radius: number;
	symbol: SymbolId;
	name: string;
	note: string;
	colour: string;
	dashed: boolean;
	/** Shows the length, the area or the radius next to the name. */
	size: boolean;
	/** Checked off while looking for a place. */
	done: boolean;
	hidden: boolean;
	/** Where the label was put, in pixels from its anchor; null finds a free side. */
	label: [number, number] | null;
}

export interface Board {
	v: 1;
	title: string;
	subtitle: string;
	items: Item[];
	/** What a look stands for, by `lookOf`; shown as the picture's legend. */
	legend: Record<string, string>;
	/** The picture has a small map that shows the region. */
	overview: boolean;
}

export interface View {
	lat: number;
	lng: number;
	zoom: number;
}

const MOST_ITEMS = 500;
const MOST_POINTS = 1500;
const MOST_RADIUS = 20_000_000;

export const itemId = () => Math.random().toString(36).slice(2, 10);

/** How many points a finished shape needs. */
export const LEAST: Record<ItemKind, number> = { point: 1, line: 2, arrow: 2, area: 3, circle: 1 };

export function newItem(kind: ItemKind, points: LngLat[], more: Partial<Item> = {}): Item {
	return {
		id: itemId(),
		kind,
		points,
		radius: kind === 'circle' ? 10_000 : 0,
		symbol: 'ring',
		name: '',
		note: '',
		colour: COLOURS[0],
		dashed: false,
		size: kind === 'line' || kind === 'area' || kind === 'circle',
		done: false,
		hidden: false,
		label: null,
		...more
	};
}

export const newBoard = (items: Item[] = [], more: Partial<Board> = {}): Board => ({
	v: 1,
	title: '',
	subtitle: '',
	items,
	legend: {},
	overview: false,
	...more
});

/** Items that look the same mean the same, so they share one line in the legend. */
export const lookOf = ({ kind, symbol, colour, dashed }: Item) =>
	[kind, kind === 'point' ? symbol : '', colour, dashed ? 'dashed' : ''].filter(Boolean).join(' ');

export const filled = (board: Board) => board.items.length > 0;

/* ---------- Reading what was stored or sent ---------- */

const text = (value: unknown, most: number) =>
	typeof value === 'string' ? value.replace(/\s+/g, ' ').trimStart().slice(0, most) : '';

/** `#rgb`, `#rrggbb` or a few names; anything else becomes the first colour. */
export function cleanColour(value: unknown): string {
	const colour = typeof value === 'string' ? value.trim().toLowerCase() : '';
	if (/^#[0-9a-f]{6}$/.test(colour)) return colour;
	const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(colour);
	if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
	const names: Record<string, string> = {
		yellow: COLOURS[0],
		orange: COLOURS[1],
		red: COLOURS[2],
		pink: COLOURS[3],
		magenta: COLOURS[3],
		purple: COLOURS[4],
		violet: COLOURS[4],
		blue: COLOURS[5],
		cyan: COLOURS[6],
		green: COLOURS[7],
		white: COLOURS[8],
		black: '#101418',
		gray: '#8a94a3',
		grey: '#8a94a3'
	};
	return names[colour] ?? COLOURS[0];
}

function cleanPoints(value: unknown): LngLat[] {
	if (!Array.isArray(value)) return [];
	const points: LngLat[] = [];
	for (const entry of value) {
		if (!Array.isArray(entry)) continue;
		const [lng, lat] = [Number(entry[0]), Number(entry[1])];
		if (Number.isFinite(lng) && Number.isFinite(lat) && Math.abs(lat) <= 90)
			points.push([Math.abs(lng) > 540 ? wrapLng(lng) : lng, lat]);
	}
	return points.length > MOST_POINTS ? thin(points, MOST_POINTS) : points;
}

/** Fewer points for the same course: drops those that change the line the least. */
export function thin(points: LngLat[], most: number): LngLat[] {
	const far = (from: number, to: number): [number, number] => {
		const [ax, ay] = points[from];
		const [bx, by] = points[to];
		const length = Math.hypot(bx - ax, by - ay) || 1e-12;
		let best: [number, number] = [0, -1];
		for (let i = from + 1; i < to; i++) {
			const [x, y] = points[i];
			const off = Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length;
			if (off >= best[0]) best = [off, i];
		}
		return best;
	};
	const kept = new Set([0, points.length - 1]);
	const open: { from: number; to: number; off: number; at: number }[] = [];
	const add = (from: number, to: number) => {
		const [off, at] = far(from, to);
		if (at > 0) open.push({ from, to, off, at });
	};
	add(0, points.length - 1);
	while (kept.size < most && open.length) {
		const next = open.reduce((best, entry, i) => (entry.off > open[best].off ? i : best), 0);
		const [{ from, to, at }] = open.splice(next, 1);
		kept.add(at);
		add(from, at);
		add(at, to);
	}
	return points.filter((_, i) => kept.has(i));
}

export function cleanItem(raw: unknown): Item | null {
	if (!raw || typeof raw !== 'object') return null;
	const value = raw as Record<string, unknown>;
	const kind = ITEM_KINDS.find((entry) => entry === value.kind);
	if (!kind) return null;
	let points = cleanPoints(value.points);
	if (points.length < LEAST[kind]) return null;
	if (LEAST[kind] === 1) points = points.slice(0, 1);
	const label = value.label;
	const radius = Number(value.radius);
	return newItem(kind, points, {
		id: typeof value.id === 'string' && /^[\w-]{1,40}$/.test(value.id) ? value.id : itemId(),
		radius: kind === 'circle' ? Math.min(MOST_RADIUS, Math.max(1, radius || 10_000)) : 0,
		symbol: SYMBOLS.find((entry) => entry === value.symbol) ?? 'ring',
		name: text(value.name, 120),
		note: text(value.note, 400),
		colour: cleanColour(value.colour),
		dashed: value.dashed === true,
		size: typeof value.size === 'boolean' ? value.size : kind !== 'point' && kind !== 'arrow',
		done: value.done === true,
		hidden: value.hidden === true,
		label:
			Array.isArray(label) && label.length === 2 && label.every((n) => Number.isFinite(n))
				? [Number(label[0]), Number(label[1])]
				: null
	});
}

/** Every id once, whatever the source did. */
function unique(items: Item[]): Item[] {
	const seen = new Set<string>();
	return items.slice(0, MOST_ITEMS).map((item) => {
		const id = seen.has(item.id) ? itemId() : item.id;
		seen.add(id);
		return id === item.id ? item : { ...item, id };
	});
}

export function cleanBoard(raw: unknown): Board | null {
	if (!raw || typeof raw !== 'object') return null;
	const value = raw as Record<string, unknown>;
	if (!Array.isArray(value.items)) return null;
	const items = value.items.map(cleanItem).filter((item): item is Item => item !== null);
	const legend = Object.entries((value.legend ?? {}) as Record<string, unknown>)
		.map(([look, words]) => [look.slice(0, 60), text(words, 80)] as const)
		.filter(([, words]) => words)
		.slice(0, 40);
	return newBoard(unique(items), {
		title: text(value.title, 120),
		subtitle: text(value.subtitle, 160),
		legend: Object.fromEntries(legend),
		overview: value.overview === true
	});
}

/** Edges of a view that was stored or sent; null when they make no sense. */
export function cleanEdges(raw: unknown): Edges | null {
	if (!Array.isArray(raw) || raw.length !== 4) return null;
	const [west, south, east, north] = raw.map(Number);
	const sound = west < east && south < north && south >= -90 && north <= 90;
	return sound && Math.abs(west) <= 540 && Math.abs(east) <= 540
		? [west, south, east, north]
		: null;
}

/** Yellow, magenta, purple, cyan and green, in the order the old tool numbered them. */
const OLD_COLOURS = [COLOURS[0], COLOURS[3], COLOURS[4], COLOURS[6], COLOURS[7]];

/** The points of the tool before the rebuild: colour by number, place by map or by screen. */
export function fromOldPoints(raw: unknown): Board | null {
	if (!Array.isArray(raw)) return null;
	const items = raw.flatMap((entry): Item[] => {
		if (!entry || typeof entry !== 'object') return [];
		const { lat, lng, x, y, headline, text: words, colorIndex, useDottedBorder, isChecked } = entry;
		// Points on embedded maps only knew their place on the screen; they keep their arrangement.
		const drawn = entry.markerMode !== 'leaflet' && Number(x) > 0 && Number(y) > 0;
		const point: LngLat = drawn
			? [37.9248 + (Number(x) - 50) * 0.16, 48.8827 - (Number(y) - 50) * 0.08]
			: [Number(lng), Number(lat)];
		if (!validPoint(point[1], point[0])) return [];
		const name = text(headline, 120) || text(words, 120);
		return [
			newItem('point', [point], {
				name,
				note: headline ? text(words, 400) : '',
				colour: OLD_COLOURS[Number(colorIndex)] ?? COLOURS[0],
				dashed: useDottedBorder === true,
				done: isChecked === true
			})
		];
	});
	return items.length ? newBoard(unique(items)) : null;
}

/** The old legend named colours by their number; a look now also has a symbol. */
export function withOldLegend(board: Board, raw: unknown): Board {
	if (!raw || typeof raw !== 'object') return board;
	const legend: Record<string, string> = {};
	for (const [number, value] of Object.entries(raw)) {
		const colour = OLD_COLOURS[Number(number)];
		const words = text(value, 80);
		if (!colour || !words) continue;
		for (const item of board.items) if (item.colour === colour) legend[lookOf(item)] = words;
	}
	return { ...board, legend: { ...legend, ...board.legend } };
}

/** What the assistant's `geo_draw` tool packs into `/geo?draw=…`. Points are [lat, lng] there. */
export function fromDrawLink(code: string): { board: Board; view: Edges | null } | null {
	try {
		const binary = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
		const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
		const data = JSON.parse(new TextDecoder().decode(bytes));
		const kinds: Record<string, ItemKind> = {
			marker: 'point',
			circle: 'circle',
			polyline: 'line',
			polygon: 'area'
		};
		const items = (Array.isArray(data?.shapes) ? data.shapes : []).flatMap(
			(shape: Record<string, unknown>) => {
				const kind = kinds[String(shape?.type)];
				if (!kind) return [];
				const turned = Array.isArray(shape.points)
					? shape.points.map((point) => (Array.isArray(point) ? [point[1], point[0]] : point))
					: [[shape.lng, shape.lat]];
				const item = cleanItem({
					kind,
					points: turned,
					radius: shape.radius ?? 1000,
					name: shape.label,
					note: shape.note,
					colour: shape.color ?? COLOURS[6],
					size: false
				});
				return item ? [item] : [];
			}
		);
		if (!items.length) return null;
		const { lat, lng } = data.center ?? {};
		const view = validPoint(Number(lat ?? NaN), Number(lng ?? NaN))
			? edgesAt(Number(lat), Number(lng), Math.min(20, Math.max(2, Number(data.zoom) || 8)))
			: null;
		return { board: newBoard(unique(items)), view };
	} catch {
		return null;
	}
}

/* ---------- Files ---------- */

const rounded = ([lng, lat]: LngLat) => [Math.round(lng * 1e6) / 1e6, Math.round(lat * 1e6) / 1e6];

/** GeoJSON with the usual style names, so other map tools show the same colours. */
export function toGeoJson(board: Board) {
	return {
		type: 'FeatureCollection' as const,
		...(board.title && { name: board.title }),
		features: board.items.map((item) => {
			const path = item.points.map(rounded);
			const geometry =
				item.kind === 'area'
					? { type: 'Polygon', coordinates: [[...path, path[0]]] }
					: item.kind === 'point' || item.kind === 'circle'
						? { type: 'Point', coordinates: path[0] }
						: { type: 'LineString', coordinates: path };
			return {
				type: 'Feature' as const,
				geometry,
				properties: {
					kind: item.kind,
					...(item.name && { name: item.name }),
					...(item.note && { description: item.note }),
					...(item.kind === 'circle' && { radius: Math.round(item.radius) }),
					...(item.kind === 'point'
						? { symbol: item.symbol, 'marker-color': item.colour }
						: { stroke: item.colour, ...(item.kind === 'area' && { fill: item.colour }) }),
					...(item.dashed && { dashed: true }),
					...(item.done && { done: true })
				}
			};
		})
	};
}

type Json = Record<string, unknown>;

function fromFeature(feature: Json): Item[] {
	const shape = feature.geometry as Json | null;
	if (!shape) return [];
	const look = (feature.properties ?? {}) as Json;
	const base = {
		name: look.name ?? look.title ?? look.Name ?? '',
		note: look.description ?? look.note ?? look.desc ?? '',
		colour: look['marker-color'] ?? look.stroke ?? look.colour ?? look.color ?? look.fill,
		symbol: look.symbol ?? 'dot',
		dashed: look.dashed,
		done: look.done,
		radius: look.radius,
		size: false
	};
	const make = (kind: ItemKind, points: unknown): Item[] => {
		const item = cleanItem({ ...base, kind, points });
		return item ? [item] : [];
	};
	const at = shape.coordinates as never[];
	// A closed outline names its first corner twice.
	const outline = (rings: unknown[][]) => (rings?.[0] ?? []).slice(0, -1);
	switch (shape.type) {
		case 'Point':
			return make(look.kind === 'circle' && look.radius ? 'circle' : 'point', [at]);
		case 'MultiPoint':
			return at.flatMap((point) => make('point', [point]));
		case 'LineString':
			return make(look.kind === 'arrow' ? 'arrow' : 'line', at);
		case 'MultiLineString':
			return at.flatMap((line) => make('line', line));
		case 'Polygon':
			return make('area', outline(at));
		case 'MultiPolygon':
			return at.flatMap((rings) => make('area', outline(rings)));
		case 'GeometryCollection':
			return ((shape.geometries as Json[]) ?? []).flatMap((geometry) =>
				fromFeature({ ...feature, geometry })
			);
		default:
			return [];
	}
}

function fromGeoJson(raw: Json): Item[] {
	if (raw.type === 'FeatureCollection' && Array.isArray(raw.features))
		return raw.features.flatMap((feature) => fromFeature(feature as Json));
	if (raw.type === 'Feature') return fromFeature(raw);
	if (typeof raw.type === 'string' && 'coordinates' in raw) return fromFeature({ geometry: raw });
	return [];
}

const plain = (html: string) =>
	html
		.replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
		.replace(/<[^>]*>/g, ' ')
		.replace(/&(amp|lt|gt|quot|apos|#\d+);/g, (whole, name: string) =>
			name.startsWith('#')
				? String.fromCodePoint(Number(name.slice(1)))
				: ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[name] ?? whole)
		)
		.replace(/\s+/g, ' ')
		.trim();

/** Placemarks from Google Earth and My Maps. Folders and styles are left out. */
function fromKml(source: string): Item[] {
	const inner = (block: string, tag: string) =>
		new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(block)?.[1] ?? '';
	return [...source.matchAll(/<Placemark[\s>][\s\S]*?<\/Placemark>/g)].flatMap(([mark]) => {
		const name = plain(inner(mark, 'name'));
		const note = plain(inner(mark, 'description'));
		const items: Item[] = [];
		for (const [tag, kind] of [
			['Point', 'point'],
			['LineString', 'line'],
			['Polygon', 'area']
		] as const) {
			for (const [block] of mark.matchAll(new RegExp(`<${tag}[\\s>][\\s\\S]*?</${tag}>`, 'g'))) {
				const points = inner(block, 'coordinates')
					.trim()
					.split(/\s+/)
					.map((entry) => entry.split(',').map(Number));
				const item = cleanItem({
					kind,
					points: kind === 'area' ? points.slice(0, -1) : points,
					name,
					note,
					symbol: 'dot',
					size: false
				});
				if (item) items.push(item);
			}
		}
		return items;
	});
}

/** A list such as "Bakhmut; 48.59, 38.00" with one place per line. */
function fromLines(source: string): Item[] {
	const items: Item[] = [];
	for (const line of source.split(/\r?\n/)) {
		if (!line.trim()) continue;
		const pattern =
			/https?:\/\/\S+|geo:\S+|[-+]?\d{1,2}[.,]\d{2,}\s*°?\s*[NS]?\s*[,;|\t ]\s*[-+]?\d{1,3}[.,]\d{2,}\s*°?\s*[EWO]?(?![\w.])|\d{1,3}°[^A-Za-z]*[NS][\s,;]*\d{1,3}°[^A-Za-z]*[EWO]\b|\b\d{1,2}[C-HJ-NP-X]\s?[A-HJ-NP-Z][A-HJ-NP-V]\s?\d{2,5}\s?\d{2,5}\b/;
		const match = pattern.exec(line);
		const point = match && parsePoint(match[0]);
		if (!match || !point) continue;
		const words = [line.slice(0, match.index), line.slice(match.index + match[0].length)]
			.map((part) => part.replace(/^[\s,;:|"'–—-]+|[\s,;:|"'–—-]+$/g, ''))
			.filter(Boolean);
		items.push(
			newItem('point', [[point.lng, point.lat]], {
				name: text(words[0], 120),
				note: text(words.slice(1).join(' '), 400),
				symbol: 'dot'
			})
		);
	}
	return items;
}

/** Any text that holds places: this tool's files, GeoJSON, KML or a list of coordinates. */
export function readPlaces(source: string): Board | null {
	const trimmed = source.trim();
	let board: Board | null = null;
	if (/^[[{]/.test(trimmed)) {
		try {
			const raw = JSON.parse(trimmed);
			board =
				cleanBoard(raw) ??
				fromOldPoints(raw) ??
				newBoard(unique(fromGeoJson(raw)), { title: text(raw?.name, 120) });
		} catch {
			return null;
		}
	} else if (/<(?:kml|Placemark)[\s>]/.test(trimmed)) board = newBoard(unique(fromKml(trimmed)));
	else board = newBoard(unique(fromLines(trimmed)));
	return board && filled(board) ? board : null;
}

/* ---------- Asking an item ---------- */

/** Length, area or radius in metres (or square metres); 0 for points. */
export function sizeOf(item: Item): number {
	if (item.kind === 'circle') return item.radius;
	if (item.kind === 'area') return polygonArea(item.points);
	return item.kind === 'point' ? 0 : pathLength(item.points);
}

/** The outline an item covers, circles included. */
export const outlineOf = (item: Item): LngLat[] =>
	item.kind === 'circle' ? ring(item.points[0], item.radius, 24) : item.points;

export const boardBounds = (items: Item[]) =>
	boundsOf(items.filter((item) => !item.hidden).flatMap(outlineOf));

/** The same item somewhere else; every point moves by the same angle. */
export const moved = (item: Item, lng: number, lat: number): Item => ({
	...item,
	points: item.points.map(([x, y]) => [x + lng, Math.max(-85, Math.min(85, y + lat))])
});

/** Where the handle for a circle's radius sits: due east. */
export const rimOf = (item: Item): LngLat => destination(item.points[0], item.radius, 90);
