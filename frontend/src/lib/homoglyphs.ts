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
const INVISIBLE = /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0]/u;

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
		.filter((char) => !INVISIBLE.test(char))
		.map((char) => CONFUSABLES[char.toLowerCase()] ?? char.toLowerCase())
		.join('')
		.replace(/\s+/g, ' ')
		.trim();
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
		invisible: [...new Set([...text].filter((char) => INVISIBLE.test(char)))]
			.map((char) => `U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`)
	};
}
