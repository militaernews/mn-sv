/** Look-alike letters and invisible characters, for spotting spoofed channel names. */

/** Letters from other scripts (and a few Latin glyphs) mapped to what they read as. */
const CONFUSABLES: Record<string, string> = {
	// Cyrillic look-alikes.
	а: 'a',
	в: 'b',
	г: 'r',
	е: 'e',
	ё: 'e',
	і: 'i',
	ј: 'j',
	к: 'k',
	м: 'm',
	н: 'h',
	о: 'o',
	п: 'n',
	р: 'p',
	с: 'c',
	т: 't',
	у: 'y',
	х: 'x',
	һ: 'h',
	ӏ: 'l',
	ш: 'w',
	ь: 'b',
	ѕ: 's',
	// Greek look-alikes.
	α: 'a',
	β: 'b',
	γ: 'y',
	ε: 'e',
	η: 'n',
	ι: 'i',
	κ: 'k',
	ν: 'v',
	ο: 'o',
	ρ: 'p',
	τ: 't',
	υ: 'u',
	χ: 'x',
	ω: 'w'
};

/** Characters that render as nothing but change the name (bidi marks, joiners, fillers). */
const INVISIBLE_RANGES: [number, number][] = [
	[0x00ad, 0x00ad],
	[0x034f, 0x034f],
	[0x061c, 0x061c],
	[0x115f, 0x1160],
	[0x17b4, 0x17b5],
	[0x180b, 0x180f],
	[0x200b, 0x200f],
	[0x202a, 0x202e],
	[0x2060, 0x206f],
	[0x3164, 0x3164],
	// Variation selectors.
	[0xfe00, 0xfe0f],
	[0xfeff, 0xfeff],
	[0xffa0, 0xffa0]
];
const isInvisible = (char: string) => {
	const code = char.codePointAt(0) ?? 0;
	return INVISIBLE_RANGES.some(([from, to]) => code >= from && code <= to);
};

export type Script = 'latin' | 'cyrillic' | 'greek' | 'other';

/** Which writing systems a text uses, in a stable order. */
export function scriptsIn(text: string): Script[] {
	const found = new Set<Script>();
	for (const char of text) {
		if (/\p{Script=Latin}/u.test(char)) found.add('latin');
		else if (/\p{Script=Cyrillic}/u.test(char)) found.add('cyrillic');
		else if (/\p{Script=Greek}/u.test(char)) found.add('greek');
		else if (/\p{Letter}/u.test(char)) found.add('other');
	}
	const order: Script[] = ['latin', 'cyrillic', 'greek', 'other'];
	return order.filter((script) => found.has(script));
}

/** The text as it reads once look-alikes are mapped to Latin and invisible marks dropped. */
export function skeleton(text: string): string {
	return [...text.normalize('NFKC')]
		.filter((char) => !isInvisible(char))
		.map((char) => CONFUSABLES[char.toLowerCase()] ?? char.toLowerCase())
		.join('')
		.replace(/\s+/g, ' ')
		.trim();
}

/** Letters that look exactly like a Latin one in most typefaces. The others above only
 *  resemble it, so on their own they are normal writing. */
const TWINS = new Set([...'авеікмнорстухјѕһӏ', ...'οναρτυκ']);

export type LetterKind = 'plain' | 'foreign' | 'invisible';

export interface Letter {
	char: string;
	/** `U+0430`. */
	code: string;
	kind: LetterKind;
	script: Script | null;
	/** The Latin letter it is taken for. */
	reads?: string;
}

const codeOf = (char: string) =>
	`U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`;

/** The main writing system of a text: the one most of its letters belong to. */
function mainScript(text: string): Script | null {
	const count = new Map<Script, number>();
	for (const char of text) {
		const [script] = scriptsIn(char);
		if (script) count.set(script, (count.get(script) ?? 0) + 1);
	}
	return [...count].toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** A name letter by letter, with the ones marked that do not belong to the rest. */
export function letters(text: string): Letter[] {
	const main = mainScript(text);
	return [...text].map((char) => {
		const [script = null] = scriptsIn(char);
		const reads = CONFUSABLES[char.toLowerCase()];
		const kind = isInvisible(char)
			? 'invisible'
			: script && script !== main && script !== 'other'
				? 'foreign'
				: 'plain';
		return { char, code: codeOf(char), kind, script, ...(reads ? { reads } : {}) };
	});
}

/** A word written only with letters that have a Latin twin, e.g. "сосо" for "coco". */
export function allTwins(text: string): boolean {
	const own = [...text.toLowerCase()].filter((char) => /\p{L}/u.test(char));
	return own.length >= 3 && own.every((char) => TWINS.has(char));
}

export type Likeness = 'same' | 'twin' | 'close' | 'different';

/** Letters that have to change to turn one text into the other, up to a limit. */
function distance(a: string, b: string, limit: number): number {
	if (Math.abs(a.length - b.length) > limit) return limit + 1;
	let row = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		const next = [i];
		for (let j = 1; j <= b.length; j++) {
			next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		}
		row = next;
	}
	return row[b.length];
}

/** How far a name can be mistaken for another: identical, only looking the same, almost the
 *  same, or different. */
export function likeness(name: string, original: string): Likeness {
	if (name === original) return 'same';
	const [a, b] = [name, original].map((text) => skeleton(text).replace(/[\s_.@-]/g, ''));
	if (a === b) return 'twin';
	const limit = Math.min(a.length, b.length) >= 8 ? 2 : 1;
	return distance(a, b, limit) <= limit ? 'close' : 'different';
}

export interface SpoofReport {
	/** What the name reads as when look-alikes are resolved. */
	skeleton: string;
	/** Writing systems used. */
	scripts: Script[];
	/** More than one letter script, the usual impersonation trick. */
	mixed: boolean;
	/** Invisible characters found, as hex code points. */
	invisible: string[];
}

export function checkName(text: string): SpoofReport {
	const scripts = scriptsIn(text);
	const letterScripts = scripts.filter((script) => script !== 'other');
	return {
		skeleton: skeleton(text),
		scripts,
		mixed: letterScripts.length > 1,
		invisible: [...new Set([...text].filter((char) => isInvisible(char)))].map(codeOf)
	};
}
