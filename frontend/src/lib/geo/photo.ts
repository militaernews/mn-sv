/** What a camera wrote into a photo: place, direction and time. Reads JPEG, WebP, PNG and HEIC
 *  alike by looking for the EXIF block. Unit-tested in `tests/frontend/geoPanels.test.ts`. */
import { validPoint, type LatLng } from './coords.js';

export interface PhotoFacts {
	at: LatLng | null;
	/** Where the camera looked, 0 = north, clockwise. */
	direction: number | null;
	/** Local time as "2026-05-04T13:37:00", with the zone when the camera knew it. */
	time: string | null;
}

/** The block sits near the start of a file; pictures can be tens of megabytes. */
const REACH = 1_500_000;

function findBlock(bytes: Uint8Array): number {
	const last = Math.min(bytes.length, REACH) - 8;
	for (let i = 0; i < last; i++) {
		const little =
			bytes[i] === 0x49 && bytes[i + 1] === 0x49 && bytes[i + 2] === 0x2a && !bytes[i + 3];
		const big =
			bytes[i] === 0x4d && bytes[i + 1] === 0x4d && !bytes[i + 2] && bytes[i + 3] === 0x2a;
		if (!little && !big) continue;
		// "Exif" directly before it, or the EXIF part of a WebP or PNG file.
		const before = String.fromCharCode(...bytes.subarray(Math.max(0, i - 12), i)).toLowerCase();
		if (before.includes('exif')) return i;
	}
	return -1;
}

/** Bytes per value of the types that matter: text, numbers and fractions. */
const SIZES: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

export function readPhoto(bytes: Uint8Array): PhotoFacts {
	const nothing: PhotoFacts = { at: null, direction: null, time: null };
	const start = findBlock(bytes);
	if (start < 0) return nothing;
	const view = new DataView(bytes.buffer, bytes.byteOffset + start, bytes.length - start);
	const little = view.getUint8(0) === 0x49;
	const short = (at: number) => view.getUint16(at, little);
	const long = (at: number) => view.getUint32(at, little);

	type Values = Map<number, number[] | string>;
	function table(at: number): Values {
		const values: Values = new Map();
		const count = short(at);
		for (let i = 0; i < Math.min(count, 200); i++) {
			const row = at + 2 + i * 12;
			const [tag, type, many] = [short(row), short(row + 2), long(row + 4)];
			const size = SIZES[type];
			if (!size || many > 200) continue;
			const place = size * many <= 4 ? row + 8 : long(row + 8);
			if (type === 2) {
				let text = '';
				for (let k = 0; k < many; k++) text += String.fromCharCode(view.getUint8(place + k));
				values.set(tag, text.replace(/\0.*$/s, '').trim());
				continue;
			}
			values.set(
				tag,
				Array.from({ length: many }, (_, k) => {
					const here = place + k * size;
					if (type === 3) return short(here);
					if (type === 4 || type === 9) return long(here);
					if (type === 5 || type === 10) return long(here) / long(here + 4);
					return view.getUint8(here);
				})
			);
		}
		return values;
	}
	const list = (value: number[] | string | undefined) => (Array.isArray(value) ? value : []);
	const text = (value: number[] | string | undefined) => (typeof value === 'string' ? value : '');

	try {
		const main = table(long(4));
		const [exifAt] = list(main.get(0x8769));
		const [gpsAt] = list(main.get(0x8825));
		const exif = exifAt ? table(exifAt) : new Map();
		const gps: Values = gpsAt ? table(gpsAt) : new Map();
		const degrees = ([d, m = 0, s = 0]: number[]) => d + (m || 0) / 60 + (s || 0) / 3600;
		const lat = degrees(list(gps.get(2))) * (text(gps.get(1)).toUpperCase() === 'S' ? -1 : 1);
		const lng = degrees(list(gps.get(4))) * (text(gps.get(3)).toUpperCase() === 'W' ? -1 : 1);
		// Phones without a fix write zeros.
		const at = validPoint(lat, lng) && (lat || lng) ? { lat, lng } : null;
		const [pointed] = list(gps.get(0x11));
		const taken = /^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d:\d\d)$/.exec(
			text(exif.get(0x9003)) || text(main.get(0x0132))
		);
		const zone = /^[+-]\d\d:\d\d$/.exec(text(exif.get(0x9011)))?.[0] ?? '';
		return {
			at,
			direction: Number.isFinite(pointed) ? pointed % 360 : null,
			time:
				taken && taken[1] > '1980' ? `${taken[1]}-${taken[2]}-${taken[3]}T${taken[4]}${zone}` : null
		};
	} catch {
		// Cut off or damaged: better no answer than a wrong one.
		return nothing;
	}
}
