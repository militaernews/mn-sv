/**
 * The map below the drawing as one plain style object: ground, place names in the reader's
 * language, relief, buildings and live layers. The page and the picture export build the same
 * style, and MapLibre only applies what changed. Unit-tested in `tests/frontend/geoBases.test.ts`.
 */
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';
import type { PointData } from './measure.js';

export const BASES = ['dark', 'streets', 'satellite', 'topo'] as const;
export type BaseId = (typeof BASES)[number];

const TILES = 'https://tiles.openfreemap.org';
/** The published style a base starts from; the topographic map is a plain picture. */
export const STYLE_URL: Record<BaseId, string | null> = {
	dark: `${TILES}/styles/dark`,
	streets: `${TILES}/styles/liberty`,
	satellite: `${TILES}/styles/liberty`,
	topo: null
};

export const CREDITS: Record<BaseId, string> = {
	dark: '© OpenStreetMap, OpenMapTiles, OpenFreeMap',
	streets: '© OpenStreetMap, OpenMapTiles, OpenFreeMap',
	satellite: '© Esri, Maxar, Earthstar Geographics · © OpenStreetMap, OpenFreeMap',
	topo: '© OpenStreetMap, SRTM · © OpenTopoMap (CC-BY-SA)'
};

export interface Extras {
	/** Relief and buildings in three dimensions. */
	three: boolean;
	/** Day of a NASA satellite picture, `YYYY-MM-DD`. */
	day: string | null;
	heat: PointData | null;
	aircraft: PointData | null;
	/** Buoys, lights and harbours from OpenSeaMap. */
	sea: boolean;
}
export const NO_EXTRAS: Extras = {
	three: false,
	day: null,
	heat: null,
	aircraft: null,
	sea: false
};

/** The credit line for everything that is on the map. */
export const creditFor = (base: BaseId, extras: Extras) =>
	[
		CREDITS[base],
		extras.three && 'Tilezen (SRTM, EU-DEM, ETOPO1)',
		(extras.day || extras.heat) && 'NASA GIBS/FIRMS',
		extras.aircraft && 'adsb.lol (ODbL)',
		extras.sea && 'OpenSeaMap'
	]
		.filter(Boolean)
		.join(' · ');

/** Place names in one language, with the Latin and then the local name to fall back on. */
export const nameIn = (lang: string): ExpressionSpecification =>
	[
		'coalesce',
		['get', `name:${lang}`],
		...(lang === 'en' ? [['get', 'name_en']] : []),
		...(lang === 'uk' ? [] : [['get', 'name:latin']]),
		['get', 'name']
	] as unknown as ExpressionSpecification;

const isName = (layer: LayerSpecification) =>
	layer.type === 'symbol' &&
	/name:latin|name_en/.test(JSON.stringify(layer.layout?.['text-field']));

const localised = (layers: LayerSpecification[], lang: string) =>
	layers.map((layer) =>
		isName(layer)
			? ({
					...layer,
					layout: { ...layer.layout, 'text-field': nameIn(lang) }
				} as LayerSpecification)
			: layer
	);

type Paint = Record<string, unknown>;
/** New paint for a layer; `undefined` takes a property away. */
function painted(layer: LayerSpecification, paint: Paint): LayerSpecification {
	const all = Object.entries({ ...(layer.paint as Paint), ...paint });
	const kept = Object.fromEntries(all.filter(([, value]) => value !== undefined));
	return { ...layer, paint: kept } as LayerSpecification;
}

/** The published dark map is almost black; this one is navy and its names can be read. */
function navy(layer: LayerSpecification): LayerSpecification[] {
	const { id, type } = layer;
	if (id === 'background') return [painted(layer, { 'background-color': '#101f36' })];
	if (id === 'water') return [painted(layer, { 'fill-color': '#081223' })];
	if (id === 'waterway') return [painted(layer, { 'line-color': '#0b1930' })];
	if (id === 'building')
		return [painted(layer, { 'fill-color': '#1b2f4d', 'fill-outline-color': '#2a4266' })];
	if (id === 'landcover_wood')
		return [
			painted(layer, { 'fill-color': '#12293a', 'fill-pattern': undefined, 'fill-opacity': 0.7 })
		];
	if (/^land/.test(id) && type === 'fill') return [painted(layer, { 'fill-color': '#14263f' })];
	if (/^highway.*casing$/.test(id)) return [painted(layer, { 'line-color': '#0c192d' })];
	if (/^highway_motorway/.test(id) && type === 'line')
		return [painted(layer, { 'line-color': '#4d6b94' })];
	if (/^(highway|road)/.test(id) && type === 'line')
		return [painted(layer, { 'line-color': '#334c70' })];
	if (/^railway/.test(id)) return [painted(layer, { 'line-color': '#2b4263' })];
	if (/^boundary_country/.test(id)) {
		const own = layer as Extract<LayerSpecification, { type: 'line' }>;
		const lines = (id: string, disputed: boolean): LayerSpecification =>
			({
				...own,
				id,
				filter: [
					'all',
					['==', ['get', 'admin_level'], 2],
					['!=', ['get', 'maritime'], 1],
					['!', ['has', 'claimed_by']],
					[disputed ? '==' : '!=', ['get', 'disputed'], 1]
				],
				paint: {
					'line-color': '#8fb0d8',
					'line-opacity': disputed ? 0.6 : 0.85,
					'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.8, 6, 1.6, 12, 3],
					...(disputed && { 'line-dasharray': [3, 2] })
				}
			}) as LayerSpecification;
		return [lines(id, false), lines(`${id}-disputed`, true)];
	}
	if (/^boundary/.test(id)) return [painted(layer, { 'line-color': '#4a648a' })];
	if (type === 'symbol') {
		const water = /water/.test(id);
		const big = /country|state|city/.test(id);
		return [
			painted(layer, {
				'text-color': water ? '#6f93c4' : big ? '#e6f0fb' : '#b9cbe0',
				'text-halo-color': '#0a1628',
				'text-halo-width': 1.4,
				'text-halo-blur': 0.4,
				'icon-opacity': 0.75
			})
		];
	}
	return [layer];
}

/** Names, borders and the larger roads that lie over a satellite picture. */
function overPicture(layer: LayerSpecification): LayerSpecification[] {
	const { id, type } = layer;
	if (type === 'symbol') {
		if (/^poi|arrow|shield/.test(id)) return [];
		const water = /water/.test(id);
		return [
			painted(layer, {
				'text-color': water ? '#cfe6ff' : '#ffffff',
				'text-halo-color': 'rgba(4, 14, 28, 0.85)',
				'text-halo-width': 1.5,
				'text-halo-blur': 0.3
			})
		];
	}
	if (/^boundary_(2|disputed)$/.test(id))
		return [painted(layer, { 'line-color': '#ffe27a', 'line-opacity': 0.9 })];
	if (/^boundary_3$/.test(id))
		return [painted(layer, { 'line-color': '#ffffff', 'line-opacity': 0.45 })];
	if (/^(road|bridge)_(motorway|trunk_primary)$/.test(id))
		return [
			painted(layer, {
				'line-color': '#ffd98a',
				'line-opacity': ['interpolate', ['linear'], ['zoom'], 6, 0.35, 12, 0.5, 16, 0.25]
			})
		];
	return [];
}

const GIBS = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best';
/** NOAA-20 passes in the early afternoon, local time. */
export const dayPicture = (day: string) =>
	`${GIBS}/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/${day}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`;

const RELIEF = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

/**
 * Puts a base and its extras together. `sharp` loads picture tiles one level finer, for
 * exports that are larger than the screen.
 */
export function buildStyle(
	base: BaseId,
	published: StyleSpecification | null,
	lang: string,
	extras: Extras = NO_EXTRAS,
	sharp = false
): StyleSpecification {
	const tileSize = sharp ? 128 : 256;
	const sources: StyleSpecification['sources'] = {};
	let layers: LayerSpecification[] = [];

	if (published && base !== 'topo') {
		sources.openmaptiles = published.sources.openmaptiles;
		if (base === 'streets') Object.assign(sources, published.sources);
		const own = published.layers.filter(({ id }) => id !== 'building-3d');
		if (base === 'dark') layers = own.flatMap(navy);
		else if (base === 'streets') layers = own;
		else layers = own.flatMap(overPicture);
		layers = localised(layers, lang);
	}
	if (base === 'satellite') {
		sources.ground = {
			type: 'raster',
			tiles: [
				'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
			],
			tileSize,
			maxzoom: 18
		};
		layers.unshift(
			{ id: 'background', type: 'background', paint: { 'background-color': '#0b1a2c' } },
			{ id: 'ground', type: 'raster', source: 'ground' }
		);
	}
	if (base === 'topo') {
		sources.ground = {
			type: 'raster',
			tiles: ['a', 'b', 'c'].map(
				(server) => `https://${server}.tile.opentopomap.org/{z}/{x}/{y}.png`
			),
			tileSize,
			maxzoom: 16
		};
		layers = [
			{ id: 'background', type: 'background', paint: { 'background-color': '#dfe6e0' } },
			{ id: 'ground', type: 'raster', source: 'ground' }
		];
	}

	/** Pictures belong below names and borders. */
	const below = (added: LayerSpecification[]) => {
		const at = layers.findIndex(({ id, type }) => type === 'symbol' || /^boundary/.test(id));
		layers.splice(at < 0 ? layers.length : at, 0, ...added);
	};
	if (extras.day) {
		sources.day = { type: 'raster', tiles: [dayPicture(extras.day)], tileSize, maxzoom: 9 };
		below([{ id: 'day', type: 'raster', source: 'day' }]);
	}
	if (extras.three) {
		const relief = {
			type: 'raster-dem',
			tiles: [RELIEF],
			encoding: 'terrarium',
			tileSize: 256,
			maxzoom: 14
		};
		sources.terrain = { ...relief } as StyleSpecification['sources'][string];
		if (base === 'dark' || base === 'streets') {
			sources.relief = { ...relief } as StyleSpecification['sources'][string];
			below([
				{
					id: 'relief',
					type: 'hillshade',
					source: 'relief',
					paint: {
						'hillshade-exaggeration': 0.35,
						'hillshade-shadow-color': '#050d1a',
						'hillshade-highlight-color': base === 'dark' ? '#5f7fae' : '#ffffff'
					}
				}
			]);
		}
		if (sources.openmaptiles) {
			const at = layers.findIndex(({ type }) => type === 'symbol');
			layers.splice(at < 0 ? layers.length : at, 0, {
				id: 'buildings',
				type: 'fill-extrusion',
				source: 'openmaptiles',
				'source-layer': 'building',
				minzoom: 13,
				filter: ['!', ['has', 'hide_3d']],
				paint: {
					'fill-extrusion-base': ['get', 'render_min_height'],
					'fill-extrusion-height': ['get', 'render_height'],
					'fill-extrusion-color': base === 'dark' ? '#33507a' : '#e6ebf1',
					'fill-extrusion-opacity': base === 'satellite' ? 0.55 : 0.85
				}
			});
		}
	}
	if (extras.sea) {
		sources.sea = {
			type: 'raster',
			tiles: ['https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png'],
			tileSize: 256,
			minzoom: 9,
			maxzoom: 18
		};
		layers.push({ id: 'sea', type: 'raster', source: 'sea', minzoom: 9 });
	}
	if (extras.heat) {
		sources.heat = { type: 'geojson', data: extras.heat };
		// Radiated heat in megawatts: most detections stay below 10, a burning refinery exceeds 100.
		const size = ['interpolate', ['linear'], ['get', 'frp'], 0, 2.5, 10, 4, 50, 6.5, 300, 11];
		const larger = size.map((value, i) => (i >= 4 && i % 2 === 0 ? Number(value) * 1.7 : value));
		layers.push({
			id: 'heat',
			type: 'circle',
			source: 'heat',
			paint: {
				'circle-radius': [
					'interpolate',
					['linear'],
					['zoom'],
					4,
					size,
					11,
					larger
				] as unknown as ExpressionSpecification,
				'circle-color': [
					'interpolate',
					['linear'],
					['get', 'frp'],
					0,
					'#ff8a1f',
					30,
					'#ff4d2e',
					120,
					'#ffe27a'
				],
				'circle-opacity': 0.88,
				'circle-stroke-color': '#3a0d06',
				'circle-stroke-width': 0.8
			}
		});
	}
	if (extras.aircraft) {
		sources.aircraft = { type: 'geojson', data: extras.aircraft };
		layers.push({
			id: 'aircraft',
			type: 'symbol',
			source: 'aircraft',
			layout: {
				'icon-image': 'mn-plane',
				'icon-size': ['interpolate', ['linear'], ['zoom'], 3, 0.6, 9, 1],
				'icon-rotate': ['get', 'track'],
				'icon-rotation-alignment': 'map',
				'icon-allow-overlap': true,
				'text-field': ['step', ['zoom'], '', 5, ['get', 'label']],
				'text-font': ['Noto Sans Regular'],
				'text-size': 11,
				'text-offset': [0, 1.5],
				'text-anchor': 'top',
				'text-optional': true
			},
			paint: {
				'text-color': '#ffffff',
				'text-halo-color': 'rgba(4, 14, 28, 0.9)',
				'text-halo-width': 1.4
			}
		});
	}

	return {
		version: 8,
		glyphs: `${TILES}/fonts/{fontstack}/{range}.pbf`,
		...(published?.sprite && { sprite: published.sprite }),
		sources,
		layers,
		...(extras.three && {
			terrain: { source: 'terrain', exaggeration: 1.2 },
			sky: {
				'sky-color': '#3f74b5',
				'horizon-color': '#c9dcf0',
				'fog-color': base === 'dark' ? '#1a2f50' : '#d8e4f0',
				'sky-horizon-blend': 0.6,
				'horizon-fog-blend': 0.5,
				'fog-ground-blend': 0.75
			}
		})
	};
}
