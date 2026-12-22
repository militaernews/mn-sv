/** The same moment in other time zones. Pure and testable. */
import type { LatLon } from '../coords.js';

export type CityId =
	'washington' | 'london' | 'berlin' | 'kyiv' | 'moscow' | 'tehran' | 'beijing' | 'tokyo';

interface City extends LatLon {
	id: CityId;
	/** Names of the time zone, newest first: older browsers only know "Europe/Kiev". */
	zones: string[];
}

export const CITIES: City[] = [
	{ id: 'washington', lat: 38.9, lon: -77.04, zones: ['America/New_York'] },
	{ id: 'london', lat: 51.51, lon: -0.13, zones: ['Europe/London'] },
	{ id: 'berlin', lat: 52.52, lon: 13.4, zones: ['Europe/Berlin'] },
	{ id: 'kyiv', lat: 50.45, lon: 30.52, zones: ['Europe/Kyiv', 'Europe/Kiev'] },
	{ id: 'moscow', lat: 55.76, lon: 37.62, zones: ['Europe/Moscow'] },
	{ id: 'tehran', lat: 35.69, lon: 51.39, zones: ['Asia/Tehran'] },
	{ id: 'beijing', lat: 39.9, lon: 116.4, zones: ['Asia/Shanghai'] },
	{ id: 'tokyo', lat: 35.68, lon: 139.69, zones: ['Asia/Tokyo'] }
];

/** The first name of a zone this browser knows. */
function known(zones: string[]): string {
	for (const zone of zones) {
		try {
			new Intl.DateTimeFormat('en', { timeZone: zone });
			return zone;
		} catch {
			// Not known here, try the older name.
		}
	}
	return 'UTC';
}

/** Minutes a time zone is ahead of UTC at a moment. Without a zone: the reader's own. */
export function offsetAt(ms: number, zones?: string[]): number {
	if (!zones) return -new Date(ms).getTimezoneOffset();
	const parts = new Intl.DateTimeFormat('en-GB', {
		timeZone: known(zones),
		hourCycle: 'h23',
		year: 'numeric',
		month: 'numeric',
		day: 'numeric',
		hour: 'numeric',
		minute: 'numeric',
		era: 'short'
	}).formatToParts(ms);
	const part = (type: Intl.DateTimeFormatPartTypes) =>
		Number(parts.find((item) => item.type === type)?.value);
	const there = new Date(0);
	const bc = parts.find((item) => item.type === 'era')?.value.startsWith('B');
	there.setUTCFullYear(bc ? 1 - part('year') : part('year'), part('month') - 1, part('day'));
	there.setUTCHours(part('hour'), part('minute'));
	return Math.round((there.getTime() - Math.floor(ms / 60_000) * 60_000) / 60_000);
}

/** `UTC+5:30`. */
export function offsetText(minutes: number): string {
	const size = Math.abs(minutes);
	const rest = size % 60;
	return `UTC${minutes < 0 ? '−' : '+'}${Math.floor(size / 60)}${rest ? `:${String(rest).padStart(2, '0')}` : ''}`;
}
