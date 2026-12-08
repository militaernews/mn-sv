/** Latin-readable labels for channels whose names use another script. */

/** Cyrillic letters as Latin, Russian and Ukrainian covered. */
const CYRILLIC: Record<string, string> = {
	а: 'a',
	б: 'b',
	в: 'v',
	г: 'g',
	ґ: 'g',
	д: 'd',
	е: 'e',
	ё: 'yo',
	є: 'ye',
	ж: 'zh',
	з: 'z',
	и: 'i',
	і: 'i',
	ї: 'yi',
	й: 'y',
	к: 'k',
	л: 'l',
	м: 'm',
	н: 'n',
	о: 'o',
	п: 'p',
	р: 'r',
	с: 's',
	т: 't',
	у: 'u',
	ф: 'f',
	х: 'kh',
	ц: 'ts',
	ч: 'ch',
	ш: 'sh',
	щ: 'shch',
	ъ: '',
	ы: 'y',
	ь: '',
	э: 'e',
	ю: 'yu',
	я: 'ya'
};

export function hasLatin(text: string): boolean {
	return /[A-Za-z]/.test(text);
}

/** Cyrillic in Latin letters, keeping each letter's case. */
export function transliterate(text: string): string {
	return [...text]
		.map((char) => {
			const lower = char.toLowerCase();
			const mapped = CYRILLIC[lower];
			if (mapped == null) return char;
			if (char === lower || !mapped) return mapped;
			return mapped[0].toUpperCase() + mapped.slice(1);
		})
		.join('');
}

/**
 * The name to show next to a channel: the name itself when it is Latin, else a
 * transliteration, else the @handle, else the name unchanged.
 */
export function displayName(name: string, username?: string | null): string {
	const trimmed = name.replace(/\s+/g, ' ').trim();
	if (hasLatin(trimmed)) return trimmed;
	const latin = transliterate(trimmed).replace(/\s+/g, ' ').trim();
	if (hasLatin(latin)) return latin;
	return username ? `@${username}` : trimmed;
}
