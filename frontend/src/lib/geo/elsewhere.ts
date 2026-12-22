/** The same place in other maps: pictures from the ground, other satellites, live data. The
 *  addresses are tested in `tests/frontend/geoPanels.test.ts`. */
import type { View } from './board.js';

export type ElsewhereKind = 'look' | 'satellite' | 'live' | 'facts';

export interface Elsewhere {
	id: string;
	name: string;
	kind: ElsewhereKind;
	href: string;
}

export function elsewhere({ lat, lng, zoom }: View, now = new Date()): Elsewhere[] {
	const [y, x] = [lat.toFixed(6), lng.toFixed(6)];
	const z = Math.round(Math.max(2, Math.min(19, zoom)));
	// Google Earth wants the height of the camera instead of a zoom level.
	const height = Math.round(40_000_000 / 2 ** z);
	const day = now.toISOString().slice(0, 10).replaceAll('-', '.');
	const time = now.toISOString().slice(11, 16);
	return [
		{
			id: 'google',
			name: 'Google Maps',
			kind: 'look',
			href: `https://www.google.com/maps/@?api=1&map_action=map&center=${y},${x}&zoom=${z}&basemap=satellite`
		},
		{
			id: 'streetview',
			name: 'Street View',
			kind: 'look',
			href: `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${y},${x}`
		},
		{
			id: 'yandex',
			name: 'Yandex Panoramas',
			kind: 'look',
			href: `https://yandex.com/maps/?ll=${x},${y}&z=${z}&l=sat,stv,sta`
		},
		{
			id: 'mapillary',
			name: 'Mapillary',
			kind: 'look',
			href: `https://www.mapillary.com/app/?lat=${y}&lng=${x}&z=${z}`
		},
		{
			id: 'earth',
			name: 'Google Earth',
			kind: 'satellite',
			href: `https://earth.google.com/web/@${y},${x},0a,${height}d,35y,0h,0t,0r`
		},
		{
			id: 'copernicus',
			name: 'Copernicus Browser',
			kind: 'satellite',
			href: `https://browser.dataspace.copernicus.eu/?zoom=${z}&lat=${y}&lng=${x}`
		},
		{
			id: 'bing',
			name: 'Bing Maps',
			kind: 'satellite',
			href: `https://www.bing.com/maps?cp=${y}~${x}&lvl=${z}&style=h`
		},
		{
			id: 'zoomearth',
			name: 'Zoom Earth',
			kind: 'satellite',
			href: `https://zoom.earth/maps/satellite/#view=${y},${x},${Math.min(z, 12)}z`
		},
		{
			id: 'deepstate',
			name: 'DeepStateMap',
			kind: 'live',
			href: `https://deepstatemap.live/en#${z}/${y}/${x}`
		},
		{
			id: 'firms',
			name: 'NASA FIRMS',
			kind: 'live',
			href: `https://firms.modaps.eosdis.nasa.gov/map/#d:24hrs;@${lng.toFixed(1)},${lat.toFixed(1)},${z}z`
		},
		{
			id: 'adsbx',
			name: 'ADS-B Exchange',
			kind: 'live',
			href: `https://globe.adsbexchange.com/?lat=${y}&lon=${x}&zoom=${z}`
		},
		{
			id: 'flightradar',
			name: 'Flightradar24',
			kind: 'live',
			href: `https://www.flightradar24.com/${lat.toFixed(2)},${lng.toFixed(2)}/${z}`
		},
		{
			id: 'marinetraffic',
			name: 'MarineTraffic',
			kind: 'live',
			href: `https://www.marinetraffic.com/en/ais/home/centerx:${lng.toFixed(1)}/centery:${lat.toFixed(1)}/zoom:${z}`
		},
		{
			id: 'osm',
			name: 'OpenStreetMap',
			kind: 'facts',
			href: `https://www.openstreetmap.org/#map=${z}/${y}/${x}`
		},
		{
			id: 'infra',
			name: 'OpenInfraMap',
			kind: 'facts',
			href: `https://openinframap.org/#${z}/${y}/${x}`
		},
		{
			id: 'railway',
			name: 'OpenRailwayMap',
			kind: 'facts',
			href: `https://www.openrailwaymap.org/?lat=${y}&lon=${x}&zoom=${z}`
		},
		{
			id: 'wikimapia',
			name: 'Wikimapia',
			kind: 'facts',
			href: `https://wikimapia.org/#lang=en&lat=${y}&lon=${x}&z=${z}&m=w`
		},
		{
			id: 'suncalc',
			name: 'SunCalc',
			kind: 'facts',
			href: `https://www.suncalc.org/#/${lat.toFixed(4)},${lng.toFixed(4)},${z}/${day}/${time}/1/0`
		}
	];
}
