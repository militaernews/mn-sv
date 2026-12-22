import { fold } from './newsmix/query.js';

/** Split text into plain and matched parts for highlighting a search needle. */
export interface Segment {
	text: string;
	hit: boolean;
}

export function highlight(value: string, query: string): Segment[] {
	const needle = query.trim().toLowerCase();
	if (!needle) return [{ text: value, hit: false }];
	const lower = value.toLowerCase();
	const parts: Segment[] = [];
	let i = 0;
	while (i < value.length) {
		const j = lower.indexOf(needle, i);
		if (j < 0) {
			parts.push({ text: value.slice(i), hit: false });
			break;
		}
		if (j > i) parts.push({ text: value.slice(i, j), hit: false });
		parts.push({ text: value.slice(j, j + needle.length), hit: true });
		i = j + needle.length;
	}
	return parts;
}

/** Like `highlight`, but marks every word of the query on its own. Accents are ignored. */
export function highlightWords(value: string, query: string): Segment[] {
	const words = fold(query).split(/\s+/).filter(Boolean);
	if (!words.length) return [{ text: value, hit: false }];
	// Folding can change the length ("ﬁ", "ä" as two code points), so fold letter by letter
	// and remember which original letter every folded one came from.
	const letters = Array.from(value);
	let folded = '';
	const origin: number[] = [];
	letters.forEach((letter, index) => {
		for (const char of fold(letter)) {
			folded += char;
			origin.push(index);
		}
	});
	const marked = new Array<boolean>(letters.length).fill(false);
	for (const word of words) {
		for (let at = folded.indexOf(word); at !== -1; at = folded.indexOf(word, at + word.length)) {
			// The "in" of "sign in" must not light up inside "signing".
			if (word.length < 3 && at > 0 && /[\p{L}\p{N}]/u.test(folded[at - 1])) continue;
			for (let i = at; i < at + word.length; i++) marked[origin[i]] = true;
		}
	}
	const parts: Segment[] = [];
	letters.forEach((letter, index) => {
		const last = parts.at(-1);
		if (last && last.hit === marked[index]) last.text += letter;
		else parts.push({ text: letter, hit: marked[index] });
	});
	return parts;
}
