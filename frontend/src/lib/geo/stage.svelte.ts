/**
 * What the map, the tools and the panels of the page share: the live map, the camera, the
 * tool in hand, the selected item and the layers. The drawn things themselves live in
 * `maps.svelte.ts`, with undo and saving.
 */
import type { Map as MapLibre, StyleSpecification } from 'maplibre-gl';
import { NO_EXTRAS, STYLE_URL, buildStyle, creditFor, type BaseId, type Extras } from './bases.js';
import {
	LEAST,
	boardBounds,
	cleanEdges,
	newItem,
	type Item,
	type ItemKind,
	type SymbolId
} from './board.js';
import type { CoordFormat, LatLng } from './coords.js';
import { boundsOf, middleOf, type Edges, type LngLat } from './measure.js';
import { maps } from './maps.svelte.js';
import { FORMATS, cropFor, pictureScale, type FormatId } from './picture.js';
import type { Box, Dot, Mark } from './scene.js';

export type Tool = 'select' | ItemKind;
export type Tab = 'points' | 'find' | 'layers' | 'picture';
/** The tool that is open among the ones for finding a place. */
export type Finder = '' | 'sun' | 'photo' | 'landmarks' | 'ai';

/** A tool's question that the next tap on the map answers. */
export interface Question {
	by: 'photo' | 'sun';
	/** The number in the photo that gets its place. */
	pair?: number;
	text: string;
	answer: (at: LngLat) => void;
}

/** A short card at a place, for things that are not part of the drawing. */
export interface Info {
	at: LngLat;
	title: string;
	lines: string[];
	href?: string;
	symbol?: SymbolId;
}

export interface Hint {
	id: string;
	at: LngLat;
	name: string;
	lines?: string[];
	href?: string;
	colour?: string;
}

/** Where a newcomer starts: all of Ukraine. */
const HOME: Edges = [22, 44.2, 40.4, 52.5];
const KEY = 'mn:geo:v1';

interface Remembered {
	/** Edges instead of a zoom, so that it fits when the window has another size. */
	view: Edges;
	base: BaseId;
	format: CoordFormat;
	panel: boolean;
	picture: FormatId;
}

const radians = Math.PI / 180;

class Stage {
	/** Null until the map can be used, and again after the page was left. */
	map = $state.raw<MapLibre | null>(null);
	/** The browser cannot draw the map, for example without graphics support. */
	failed = $state(false);
	size = $state.raw({ w: 0, h: 0 });
	/** The part of the map that no panel covers. */
	free = $state.raw<Box>({ x: 0, y: 0, w: 0, h: 0 });
	camera = $state.raw({ lat: 48.6, lng: 32.6, zoom: 5.4, bearing: 0, pitch: 0 });
	/** What the map shows first. */
	start = HOME;

	tool = $state<Tool>('select');
	/** Stays with the tool after something was placed. */
	several = $state(false);
	/** Corners of a line or an area that is not finished yet. */
	draft = $state.raw<LngLat[]>([]);
	/** The place below the mouse pointer. */
	pointer = $state.raw<LngLat | null>(null);
	selected = $state('');
	info = $state.raw<Info | null>(null);
	/** The look of the next thing to be placed: whatever was used last. */
	look = $state.raw<Pick<Item, 'symbol' | 'colour'>>({ symbol: 'ring', colour: '#ffcc00' });
	/** Numbered places of the open tool, such as search results; not part of the drawing. */
	hints = $state.raw<Hint[]>([]);
	/** Takes the next tap on the map instead of the tool, for example to match a photo. */
	asking = $state.raw<Question | null>(null);
	/** Drawn over the map by a panel, such as the sun's course. */
	guide = $state.raw<Mark[]>([]);

	tab = $state<Tab>('points');
	finder = $state<Finder>('');
	/** What is open next to the map: a map by someone else, or the photo that is compared. */
	beside = $state.raw<{ kind: 'photo' } | { kind: 'site'; name: string; url: string } | null>(null);
	panel = $state(true);
	base = $state<BaseId>('dark');
	extras = $state.raw<Extras>(NO_EXTRAS);
	format = $state<CoordFormat>('decimal');
	picture = $state<FormatId>('wide');
	/** The published styles that were loaded so far. */
	#styles = $state.raw<Record<string, StyleSpecification>>({});

	item = $derived(maps.doc.items.find(({ id }) => id === this.selected) ?? null);
	credit = $derived(creditFor(this.base, this.extras));

	/** The part of the map that goes into the picture, while the picture is being set up. */
	crop = $derived.by((): Box | null => {
		const { free } = this;
		if (this.tab !== 'picture' || !this.panel || !free.w) return null;
		const crop = cropFor(this.picture, free.w, free.h);
		return { ...crop, x: free.x + crop.x, y: free.y + crop.y };
	});
	/** Size of signs and texts: in a picture they keep their share of it. */
	scale = $derived(this.crop ? pictureScale(this.crop) : 1);

	/** The style for the chosen base; null while it is still loading. */
	style(lang: string, sharp = false): StyleSpecification | null {
		const url = STYLE_URL[this.base];
		const published = url ? this.#styles[url] : null;
		if (url && !published) return null;
		return buildStyle(this.base, published, lang, this.extras, sharp);
	}

	async loadBase(base: BaseId) {
		const url = STYLE_URL[base];
		if (!url || this.#styles[url]) return;
		const response = await fetch(url);
		if (!response.ok) throw new Error(`Map style: ${response.status}`);
		this.#styles = { ...this.#styles, [url]: await response.json() };
	}

	/** True when there was a view to come back to. */
	recall(): boolean {
		try {
			const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Remembered> | null;
			if (!kept) return false;
			this.start = cleanEdges(kept.view) ?? HOME;
			if (kept.base && kept.base in STYLE_URL) this.base = kept.base;
			if (kept.format === 'dms' || kept.format === 'mgrs') this.format = kept.format;
			if (kept.panel === false) this.panel = false;
			if (kept.picture && kept.picture in FORMATS) this.picture = kept.picture;
			return true;
		} catch {
			// Unreadable or blocked storage: start with the usual view.
			return false;
		}
	}

	remember() {
		const kept: Remembered = {
			view: this.seen(this.#box) ?? this.start,
			base: this.base,
			format: this.format,
			panel: this.panel,
			picture: this.picture
		};
		try {
			localStorage.setItem(KEY, JSON.stringify(kept));
		} catch {
			// Private mode: the next visit starts with the usual view.
		}
	}

	/** Leaves nothing behind that would surprise on the way back to the page. */
	leave() {
		this.tool = 'select';
		this.tab = 'points';
		this.selected = this.finder = '';
		this.draft = this.hints = this.guide = [];
		this.asking = this.info = this.beside = null;
		this.extras = NO_EXTRAS;
	}

	/** Where a place is on the screen; null for places behind the camera of a tilted map. */
	project = (point: LngLat): Dot | null => {
		const { map, camera, size } = this;
		if (!map || !size.w) return null;
		if (camera.pitch > 1) {
			const world = 512 * 2 ** camera.zoom;
			const flat = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * radians) / 2));
			const right = ((point[0] - camera.lng) / 360) * world;
			const up = ((flat(point[1]) - flat(camera.lat)) / (2 * Math.PI)) * world;
			const ahead =
				right * Math.sin(camera.bearing * radians) + up * Math.cos(camera.bearing * radians);
			const away = 1.5 * size.h;
			if (away + ahead * Math.sin(camera.pitch * radians) < 0.1 * away) return null;
		}
		const { x, y } = map.project(point);
		return [x, y];
	};

	/** Middle of the part of the map that can be seen. */
	centre = $derived.by((): LatLng => {
		const { map, camera } = this;
		const { x, y, w, h } = this.crop ?? this.free;
		if (!map || !w) return camera;
		const { lat, lng } = map.unproject([x + w / 2, y + h / 2]);
		return { lat, lng };
	});

	/* ---------- Drawing ---------- */

	take(tool: Tool) {
		this.draft = [];
		this.asking = null;
		this.info = null;
		this.tool = tool === this.tool ? 'select' : tool;
		if (this.tool !== 'select') this.selected = '';
	}

	add(item: Item) {
		maps.change({ items: [...maps.doc.items, item] });
		this.selected = item.id;
		if (!this.several) this.tool = 'select';
	}

	/** A tap on the map with a tool in hand. */
	place(at: LngLat) {
		const { tool, look } = this;
		if (tool === 'select') return;
		if (tool === 'point') this.add(newItem('point', [at], look));
		else if (tool === 'circle') {
			// A fifth of what can be seen, as a whole number of kilometres where that fits.
			const across =
				40_075_017 * Math.cos(at[1] * radians) * (this.free.w / (512 * 2 ** this.camera.zoom));
			const radius = Number((across / 5).toPrecision(1));
			this.add(newItem('circle', [at], { colour: look.colour, radius }));
		} else this.draft = [...this.draft, at];
	}

	/** Turns the corners placed so far into a line, an arrow or an area. */
	finish() {
		const { tool, draft } = this;
		if (tool === 'select' || tool === 'point' || tool === 'circle') return;
		if (draft.length >= LEAST[tool]) {
			this.draft = [];
			this.add(newItem(tool, draft, { colour: this.look.colour, size: tool !== 'arrow' }));
		}
	}

	/** Steps back out of whatever is going on; false when there was nothing to leave. */
	cancel(): boolean {
		if (this.draft.length) this.draft = [];
		else if (this.asking) this.asking = null;
		else if (this.tool !== 'select') this.tool = 'select';
		else if (this.info) this.info = null;
		else if (this.selected) this.selected = '';
		else return false;
		return true;
	}

	edit(id: string, patch: Partial<Item>, key = '') {
		const items = maps.doc.items.map((item) => (item.id === id ? { ...item, ...patch } : item));
		if (patch.symbol) this.look = { ...this.look, symbol: patch.symbol };
		if (patch.colour) this.look = { ...this.look, colour: patch.colour };
		maps.change({ items }, key && `${key}:${id}`);
	}

	remove(id: string) {
		maps.change({ items: maps.doc.items.filter((item) => item.id !== id) });
		if (this.selected === id) this.selected = '';
	}

	/* ---------- Moving the camera ---------- */

	#calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

	/** Where things are shown: in the picture while it is set up, else clear of the panels. */
	get #box(): Box {
		return this.crop ?? this.free;
	}

	goTo({ lat, lng }: LatLng, zoom?: number) {
		const { map, camera, size } = this;
		if (!map) return;
		const { x, y, w, h } = this.#box;
		const next = zoom ?? Math.max(camera.zoom, 11);
		// The middle of the box, seen from the middle of the whole map.
		const offset: [number, number] = [x + w / 2 - size.w / 2, y + h / 2 - size.h / 2];
		const target = { center: [lng, lat] as LngLat, zoom: next, offset };
		if (this.#calm()) map.easeTo({ ...target, duration: 0 });
		else map.flyTo({ ...target, speed: 1.9, maxDuration: 2200 });
	}

	/** Shows items as large as they fit; all visible ones by default. */
	show(items: Item[] = maps.doc.items.filter((item) => !item.hidden)) {
		const bounds = boardBounds(items);
		if (bounds) this.showBounds(bounds);
	}

	/** Moves the map only when the item is out of sight. */
	bring(item: Item) {
		const [lng, lat] = middleOf(item.points);
		const dot = this.project([lng, lat]);
		const { x, y, w, h } = this.#box;
		const edge = 20;
		if (
			dot &&
			dot[0] > x + edge &&
			dot[0] < x + w - edge &&
			dot[1] > y + edge &&
			dot[1] < y + h - edge
		)
			return;
		if (item.points.length > 1) this.show([item]);
		else this.goTo({ lat, lng }, this.camera.zoom);
	}

	/** How far the panels reach into the map from each side, and some air on top. */
	padding(edge = 0) {
		const { size } = this;
		const { x, y, w, h } = this.#box;
		return {
			left: x + edge,
			top: y + edge,
			right: Math.max(0, size.w - x - w) + edge,
			bottom: Math.max(0, size.h - y - h) + edge
		};
	}

	showBounds(edges: Edges, maxZoom = 13) {
		const { w, h } = this.#box;
		const padding = this.padding(Math.max(16, Math.min(90, Math.min(w, h) * 0.12)));
		this.map?.fitBounds(edges, { padding, maxZoom, duration: this.#calm() ? 0 : 900 });
	}

	showPlaces(points: LngLat[]) {
		const bounds = boundsOf(points);
		if (bounds) this.showBounds(bounds);
	}

	/** The edges of what can be seen, of the whole free part or of the picture. */
	seen({ x, y, w, h }: Box = this.free): Edges | null {
		const { map } = this;
		if (!map || !w) return null;
		const corners = [
			[x, y],
			[x + w, y],
			[x + w, y + h],
			[x, y + h]
		].map((dot): LngLat => {
			const { lng, lat } = map.unproject(dot as Dot);
			return [lng, lat];
		});
		return boundsOf(corners);
	}

	/** There is a drawing, but none of it can be seen. */
	lost = $derived.by(() => {
		void this.camera;
		const edges = this.seen(this.crop ?? this.free);
		const items = maps.doc.items.filter((item) => !item.hidden);
		if (!edges || !items.length) return false;
		const [west, south, east, north] = edges;
		return items.every((item) => {
			const own = boardBounds([item]);
			return !own || own[0] > east || own[2] < west || own[1] > north || own[3] < south;
		});
	});
}

export const stage = new Stage();
