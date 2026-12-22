/** Finds the coordinates inside links to online maps. Pure and testable. */
import type { LatLon } from '../coords.js';
import { readUrl } from './links.js';

const NUMBER = String.raw`-?\d{1,3}(?:\.\d+)?`;
const PAIR = new RegExp(`^\\s*(${NUMBER})\\s*[,~]\\s*(${NUMBER})`);
/** `@52.52,13.405,14z` in Google Maps and Google Earth. */
const AT = new RegExp(`@(${NUMBER}),(${NUMBER})(?=[,/]|$)`);
/** The pin of a place, which is more exact than the middle of the map. */
const PIN = new RegExp(`!3d(${NUMBER})!4d(${NUMBER})`);
/** `#map=16/52.52/13.405` (OpenStreetMap) and `#11/48.2/37.9` (most other maps). */
const HASH = new RegExp(`#(?:map=)?\\d+(?:\\.\\d+)?/(${NUMBER})/(${NUMBER})`);
const PAIR_KEYS = ['q', 'query', 'll', 'center', 'coordinate', 'cp', 'viewpoint', 'daddr'];

function point(lat: string | null, lon: string | null): LatLon | null {
	if (!lat || !lon) return null;
	const [a, b] = [Number(lat), Number(lon)];
	return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180
		? { lat: a, lon: b }
		: null;
}

const fromMatch = (match: RegExpMatchArray | null) => (match ? point(match[1], match[2]) : null);

export function coordsInLink(text: string): LatLon | null {
	const geo = text.trim().match(new RegExp(`^geo:(${NUMBER}),(${NUMBER})`, 'i'));
	if (geo) return fromMatch(geo);
	const url = readUrl(text);
	if (!url) return null;
	let path = url.pathname;
	try {
		path = decodeURIComponent(path);
	} catch {
		// Not UTF-8: the numbers are plain digits either way.
	}
	const params = url.searchParams;
	// Yandex writes the longitude first.
	if (/(^|\.)yandex\.[a-z.]+$/.test(url.hostname)) {
		const pair = (params.get('pt') ?? params.get('ll'))?.match(PAIR);
		return pair ? point(pair[2], pair[1]) : null;
	}
	const pin = fromMatch(path.match(PIN));
	if (pin) return pin;
	const inHash = new URLSearchParams(url.hash.slice(1));
	for (const source of [params, inHash]) {
		const marker = point(source.get('mlat'), source.get('mlon'));
		if (marker) return marker;
		const lon = source.get('lon') ?? source.get('lng') ?? source.get('long');
		const plain = point(source.get('lat'), lon);
		if (plain) return plain;
	}
	for (const key of PAIR_KEYS) {
		const pair = fromMatch(params.get(key)?.match(PAIR) ?? null);
		if (pair) return pair;
	}
	return fromMatch(path.match(AT)) ?? fromMatch(url.hash.match(HASH));
}
