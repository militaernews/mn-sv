/** Situation maps by others, to look at beside one's own map, and the links people add
 *  themselves. Unit-tested in `tests/frontend/geoPanels.test.ts`. */
import type { View } from './board.js';
import type { Words } from './words.js';

export const TOPICS = ['front', 'events', 'losses', 'works', 'tools', 'regions'] as const;
export type Topic = (typeof TOPICS)[number];

export interface Source {
	name: string;
	url: string;
	topic: Topic;
	/** What it shows, where the name does not say so. */
	note?: Words;
	/** Does not allow being shown inside other sites. */
	apart?: true;
}

const my = (id: string) => `https://www.google.com/maps/d/embed?mid=${id}`;

export const SOURCES: Source[] = [
	{ topic: 'front', name: 'DeepStateMap', url: 'https://deepstatemap.live/en/' },
	{
		topic: 'front',
		name: 'Institute for the Study of War',
		url: 'https://storymaps.arcgis.com/stories/36a7f6a6f5a9448496de641cf64bd375'
	},
	{
		topic: 'front',
		name: 'Militaryland',
		note: { en: 'Deployment', de: 'Aufstellung', uk: 'Розташування' },
		url: 'https://militaryland.net/maps/deployment-map'
	},
	{ topic: 'front', name: 'Suriyak Maps', url: my('1V8NzjQkzMOhpuLhkktbiKgodOQ27X6IV') },
	{ topic: 'front', name: 'Ukraine Control Map', url: my('1xPxgT8LtUjuspSOGHJc2VzA5O5jWMTE') },
	{ topic: 'front', name: 'Dnipro Osint', url: my('1eFmrjREW1Hr73m9ybVOUjmOAd990Ifs') },
	{ topic: 'front', name: 'Kalibrated', url: my('1VcGZiwrEi8t9kXvVnWNEmO5ScvBWK6A') },
	{ topic: 'front', name: 'UA Hudson War Mapping', url: my('15Xv8fKfmyqVZWI-pU7ZLjuQvNP77PPE') },
	{
		topic: 'front',
		name: 'Rondeli Foundation',
		note: { en: 'Russian units', de: 'Russische Einheiten', uk: 'Російські підрозділи' },
		url: 'https://gfsis.org.ge/maps/russian-military-forces',
		apart: true
	},
	{
		topic: 'front',
		name: 'map.army',
		note: { en: 'Kursk', de: 'Kursk', uk: 'Курськ' },
		url: 'https://www.map.army/?ShareID=1029769&UserType=RO-JrW5lMVV'
	},
	{ topic: 'events', name: 'Liveuamap', url: 'https://liveuamap.com/', apart: true },
	{ topic: 'events', name: 'GeoConfirmed', url: 'https://geoconfirmed.org/', apart: true },
	{
		topic: 'events',
		name: 'Militaryland',
		note: { en: 'Invasion', de: 'Invasion', uk: 'Вторгнення' },
		url: 'https://militaryland.net/maps/russian-invasion/'
	},
	{
		topic: 'events',
		name: 'Russo-Ukraine War',
		note: { en: 'Logistics', de: 'Logistik', uk: 'Логістика' },
		url: my('1_JYk9u6A-TBxADdy2oqLfjFQr5koKT8')
	},
	{
		topic: 'events',
		name: 'Recap Map',
		note: { en: 'Bakhmut', de: 'Bachmut', uk: 'Бахмут' },
		url: my('1-2Smeu-61CyCCdbHQ32Z6uJ6wbGdsZE')
	},
	{ topic: 'events', name: 'Islamic World News', url: my('1M-_ymjR9xwOK7KMikOcUFSAE1ac') },
	{
		topic: 'events',
		name: 'Apport',
		note: { en: 'Kursk', de: 'Kursk', uk: 'Курськ' },
		url: my('1Vd2MAiYBKRt1iEXZv6F39TWM3MP-3yY')
	},
	{
		topic: 'events',
		name: 'ZD-YrVB',
		note: { en: 'Kursk', de: 'Kursk', uk: 'Курськ' },
		url: my('1ZD-YrVB91qrF3EaagUOs7ur6Byj7YfE')
	},
	{
		topic: 'losses',
		name: 'WarSpotting',
		url: 'https://ukr.warspotting.net/map/',
		apart: true
	},
	{
		topic: 'losses',
		name: 'Geolocated losses',
		url: my('1zn614O85rZZz9eNpTWyA3Y8afIZ9jXE')
	},
	{
		topic: 'losses',
		name: 'UkrDailyUpdate',
		url: 'https://map.ukrdailyupdate.com/',
		apart: true
	},
	{
		topic: 'losses',
		name: 'Osint Varta',
		note: { en: 'Arms industry', de: 'Rüstungsindustrie', uk: 'Оборонна промисловість' },
		url: 'https://map.osint-varta.com.ua/',
		apart: true
	},
	{
		topic: 'works',
		name: 'Brady Africk',
		note: { en: 'Fortifications', de: 'Befestigungen', uk: 'Укріплення' },
		url: my('1rRKs40IEbGRsV0Fhky25l5OkPJ_vUvQ')
	},
	{
		topic: 'works',
		name: 'Clément Molin',
		note: { en: 'Fortifications', de: 'Befestigungen', uk: 'Укріплення' },
		url: my('1HGTwN8Nx6vsl3n8UnsmZnFhonE_ziAU')
	},
	{ topic: 'works', name: 'OpenRailwayMap', url: 'https://www.openrailwaymap.org/' },
	{ topic: 'works', name: 'OpenInfraMap', url: 'https://openinframap.org/', apart: true },
	{
		topic: 'tools',
		name: 'EO Browser',
		note: { en: 'Satellite pictures', de: 'Satellitenbilder', uk: 'Супутникові знімки' },
		url: 'https://apps.sentinel-hub.com/eo-browser/'
	},
	{
		topic: 'tools',
		name: 'ShadeMap',
		note: { en: 'Shadows', de: 'Schatten', uk: 'Тіні' },
		url: 'https://shademap.app/'
	},
	{
		topic: 'tools',
		name: 'Topographic map',
		note: { en: 'Heights', de: 'Höhen', uk: 'Висоти' },
		url: 'https://en-gb.topographic-map.com/map-wmv51/Ukraine/'
	},
	{
		topic: 'tools',
		name: 'Fishermap',
		note: { en: 'Depths of the Dnipro', de: 'Tiefen des Dnipro', uk: 'Глибини Дніпра' },
		url: 'https://ua.fishermap.org/depth-map/dnepr-reka-ukraina/',
		apart: true
	},
	{
		topic: 'regions',
		name: 'Suriyak Maps',
		note: { en: 'Gaza', de: 'Gaza', uk: 'Газа' },
		url: my('1SrPdIEnbc9pLZIL_nD02rfOGiUuAboc')
	},
	{
		topic: 'regions',
		name: 'Epic Fury Map',
		note: { en: 'Iran', de: 'Iran', uk: 'Іран' },
		url: my('1grL800fMN6Q3_1jQM75Zy5iGcaQWnrw')
	},
	{
		topic: 'regions',
		name: 'Clément Molin',
		note: { en: 'Sudan', de: 'Sudan', uk: 'Судан' },
		url: my('1cd6umI2sZASnKo91dMkP8g-AqJ5ISJY')
	},
	{
		topic: 'regions',
		name: 'Vista Maps',
		note: { en: 'Sudan', de: 'Sudan', uk: 'Судан' },
		url: my('1lN9T6hcpzauhEdsA0YG8uBcTiv39Mmk')
	},
	{
		topic: 'regions',
		name: 'Clément Molin',
		note: { en: 'Kosovo', de: 'Kosovo', uk: 'Косово' },
		url: my('17ptxgYuee2f76FJH0I_2crnxwIRLzIQ')
	},
	{
		topic: 'regions',
		name: 'Clément Molin',
		note: { en: 'Somalia', de: 'Somalia', uk: 'Сомалі' },
		url: my('1J0vLwLJFiVQt46D78plIFPMDTO-EPCo')
	},
	{
		topic: 'regions',
		name: 'Clément Molin',
		note: { en: 'Rwanda', de: 'Ruanda', uk: 'Руанда' },
		url: my('1jnOYWJ-uAGu2h_5mwgpshgxJ6MjXODs')
	}
];

/** The same map at the place one is looking at, for the sites that can be told where to start. */
export function sourceAt(url: string, { lat, lng, zoom }: View): string {
	const [y, x, z] = [lat.toFixed(5), lng.toFixed(5), String(Math.round(zoom))];
	const link = new URL(url);
	const { hostname, pathname, searchParams } = link;
	if (hostname === 'www.google.com' && pathname.startsWith('/maps/d/')) {
		searchParams.set('ll', `${y},${x}`);
		searchParams.set('z', z);
	} else if (hostname === 'deepstatemap.live') return `https://deepstatemap.live/en#${z}/${y}/${x}`;
	else if (hostname === 'openinframap.org') return `https://openinframap.org/#${z}/${y}/${x}`;
	else if (hostname.endsWith('openrailwaymap.org')) {
		searchParams.set('lat', y);
		searchParams.set('lon', x);
		searchParams.set('zoom', z);
	} else if (hostname.endsWith('topographic-map.com')) {
		searchParams.set('center', `${y},${x}`);
		searchParams.set('zoom', z);
	}
	return link.href;
}

/** Whether `sourceAt` can take the reader to a place on that site. */
export const knowsPlaces = (url: string) =>
	sourceAt(url, { lat: 1, lng: 1, zoom: 9 }) !== new URL(url).href;

/* ---------- Links people add themselves ---------- */

export interface OwnLink {
	name: string;
	url: string;
}
const MOST = 60;

/** Only secure addresses can be shown inside the page. Links to edit a Google map become the
 *  one that can be embedded. */
export function readLink(text: string): string | null {
	let link: URL;
	try {
		link = new URL(/^[a-z]+:/i.test(text.trim()) ? text.trim() : `https://${text.trim()}`);
	} catch {
		return null;
	}
	if (link.protocol !== 'https:' || !link.hostname.includes('.')) return null;
	if (link.hostname.endsWith('google.com') && /^\/maps\/d\//.test(link.pathname)) {
		const id = link.searchParams.get('mid');
		if (id) return my(id);
	}
	return link.href;
}

export function cleanLinks(raw: unknown): OwnLink[] {
	if (!Array.isArray(raw)) return [];
	const seen = new Set<string>();
	return raw
		.flatMap((entry): OwnLink[] => {
			const url = typeof entry?.url === 'string' ? readLink(entry.url) : null;
			if (!url || seen.has(url)) return [];
			seen.add(url);
			const name = typeof entry.name === 'string' ? entry.name.trim().slice(0, 80) : '';
			return [{ name: name || new URL(url).hostname, url }];
		})
		.slice(0, MOST);
}

/** Links added before the rebuild, stored between the ones that came with the tool. */
export const oldLinks = (raw: unknown) =>
	cleanLinks(Array.isArray(raw) ? raw.filter((entry) => entry?.isCustom === true) : []);
