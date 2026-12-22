/**
 * Heat detections of NASA's VIIRS satellites: fires, burning depots, sometimes industry.
 * Read straight from the public map tiles, so no key is needed. Unit-tested in
 * `tests/frontend/geoTiles.test.ts`.
 */
import type { PointData } from './measure.js';
import { readPoints } from './mvt.js';

export const SATELLITES = ['NOAA20', 'NOAA21'] as const;

export interface Heat {
	id: string;
	lat: number;
	lng: number;
	/** Time of the overflight, ISO in UTC. */
	time: string;
	/** Radiated heat in megawatts. */
	power: number;
	confidence: 'low' | 'nominal' | 'high';
}

export interface HeatTile {
	z: number;
	row: number;
	col: number;
}

/** The finest level that still covers an area with few tiles; none of them is thinned out. */
export function heatTiles(
	[west, south, east, north]: [number, number, number, number],
	most = 4
): HeatTile[] {
	const at = (z: number) => {
		const size = 288 / 2 ** z;
		const tiles: HeatTile[] = [];
		const last = { col: Math.ceil(360 / size) - 1, row: Math.ceil(180 / size) - 1 };
		const from = {
			col: Math.max(0, Math.floor((west + 180) / size)),
			row: Math.max(0, Math.floor((90 - north) / size))
		};
		const to = {
			col: Math.min(last.col, Math.floor((east + 180) / size)),
			row: Math.min(last.row, Math.floor((90 - south) / size))
		};
		for (let row = from.row; row <= to.row; row++)
			for (let col = from.col; col <= to.col; col++) tiles.push({ z, row, col });
		return tiles;
	};
	for (let z = 6; z > 0; z--) {
		const tiles = at(z);
		if (tiles.length <= most) return tiles;
	}
	return at(0);
}

export const heatUrl = (satellite: string, day: string, { z, row, col }: HeatTile) =>
	`https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/VIIRS_${satellite}_Thermal_Anomalies_375m_All/default/${day}/500m/${z}/${row}/${col}.mvt`;

export function readHeat(bytes: Uint8Array): Heat[] {
	return readPoints(bytes).flatMap(({ properties: p }): Heat[] => {
		const [lat, lng, power] = [Number(p.LATITUDE), Number(p.LONGITUDE), Number(p.FRP)];
		const time = `${p.ACQ_DATE}T${p.ACQ_TIME}:00Z`;
		if (!Number.isFinite(lat) || !Number.isFinite(lng) || Number.isNaN(Date.parse(time))) return [];
		const confidence = p.CONFIDENCE === 'low' || p.CONFIDENCE === 'high' ? p.CONFIDENCE : 'nominal';
		const id = `${p.SATELLITE}-${p.ACQ_DATE}-${p.ACQ_TIME}-${lat}-${lng}`;
		return [{ id, lat, lng, time, power: Number.isFinite(power) ? power : 0, confidence }];
	});
}

/** One point per detection, although tiles repeat them at their edges; the hottest on top. */
export function heatData(lists: Heat[][]): PointData<Heat> {
	const all = new Map(lists.flat().map((heat) => [heat.id, heat]));
	return {
		type: 'FeatureCollection',
		features: [...all.values()]
			.sort((a, b) => a.power - b.power)
			.map((heat) => ({
				type: 'Feature',
				geometry: { type: 'Point', coordinates: [heat.lng, heat.lat] },
				properties: { ...heat, frp: heat.power }
			}))
	};
}

/** The last days up to `now`, the latest first, as `YYYY-MM-DD`. */
export const lastDays = (count: number, now = Date.now()) =>
	Array.from({ length: count }, (_, i) =>
		new Date(now - i * 86_400_000).toISOString().slice(0, 10)
	);
