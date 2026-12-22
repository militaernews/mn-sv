/** Tells what a pasted text is and which converter reads it. Pure and testable. */
import { parseLatLon, type LatLon } from '../coords.js';
import { parseDuration } from './duration.js';
import { cleanLink } from './links.js';
import { coordsInLink } from './mapLinks.js';
import { parseMgrs } from './mgrs.js';
import { readPosts } from './postId.js';
import { readMoment } from './time.js';

export type ToolId = 'time' | 'post' | 'coords' | 'duration' | 'link' | 'name';
export const TOOL_IDS: ToolId[] = ['time', 'post', 'coords', 'duration', 'link', 'name'];

/** A place written as decimal degrees, degrees and minutes, grid reference or map link. */
export function readPlace(text: string): LatLon | null {
	return parseMgrs(text) ?? coordsInLink(text) ?? parseLatLon(text);
}

/** Two numbers and nothing else, so a date or a sentence never counts as a place. */
const PLAIN_PAIR = /^[(]?\s*-?\d{1,3}([.,]\d+)?\s*°?\s*[,;\s/]\s*-?\d{1,3}([.,]\d+)?\s*°?\s*[)]?$/;
const WITH_LETTERS = /^[\d\s.,;°'"′″NSEWOd-]+$/i;

function isPlace(text: string): boolean {
	if (parseMgrs(text) || coordsInLink(text)) return true;
	const shaped = PLAIN_PAIR.test(text) || (WITH_LETTERS.test(text) && /[NS]/i.test(text));
	return shaped && parseLatLon(text) !== null;
}

/** Whether a converter gets a result out of a text. */
export function canRead(tool: ToolId, text: string, now = Date.now()): boolean {
	const raw = text.trim();
	if (!raw) return false;
	if (tool === 'time') return readMoment(raw) !== null;
	if (tool === 'post') return readPosts(raw, now).length > 0;
	if (tool === 'coords') return readPlace(raw) !== null;
	if (tool === 'duration') return parseDuration(raw) !== null;
	if (tool === 'link') return cleanLink(raw) !== null;
	return true;
}

/** The converters that fit a text, the best one first. */
export function recognise(text: string, now = Date.now()): ToolId[] {
	const raw = text.trim();
	if (!raw) return [];
	const isLink =
		/^[a-z][a-z\d+.-]*:\/\//i.test(raw) || /^(www\.|[^\s/@]+\.\p{L}{2,}\/)/iu.test(raw);
	const post = readPosts(raw, now).length > 0;
	if (isLink) {
		return (['post', 'coords', 'link'] as const).filter((tool) =>
			tool === 'post' ? post : canRead(tool, raw, now)
		);
	}
	if (/^-?\d+(\.\d+)?$/.test(raw)) {
		const digits = raw.replace(/\D/g, '').length;
		// Nobody measures a length of time in hundreds of millions of seconds.
		if (digits < 9) return ['duration', 'time'];
		return (['post', 'time'] as const)
			.filter((tool) => (tool === 'post' ? post : readMoment(raw) !== null))
			.toSorted((a, b) => (digits <= 16 ? (a === 'time' ? -1 : b === 'time' ? 1 : 0) : 0));
	}
	if (post) return ['post'];
	if (readMoment(raw)) return ['time'];
	if (isPlace(raw)) return ['coords'];
	if (parseDuration(raw) !== null) return ['duration'];
	return /\p{L}{2}/u.test(raw) ? ['name'] : [];
}

export interface Conversion {
	tool: ToolId;
	text: string;
	/** The second value it is compared with. */
	other: string;
	/** What else was set: the platform of a bare ID, the moment for the shadows at a place. */
	at: string;
}

/** The part after `#` for a conversion. It never leaves the browser, unlike a query. */
export function toHash({ tool, text, other, at }: Conversion): string {
	const params = new URLSearchParams();
	// The page opens with this tool anyway.
	if (tool === TOOL_IDS[0] && !text.trim() && !other.trim()) return '';
	params.set(tool, text.trim());
	if (other.trim()) params.set('to', other.trim());
	if (at) params.set('at', at);
	return params.toString();
}

export function fromHash(hash: string): Conversion | null {
	const params = new URLSearchParams(hash.replace(/^#/, ''));
	const tool = TOOL_IDS.find((id) => params.has(id));
	if (!tool) return null;
	const get = (key: string) => params.get(key) ?? '';
	return { tool, text: get(tool), other: get('to'), at: get('at') };
}
