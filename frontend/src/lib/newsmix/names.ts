/** Latin-readable labels for channels whose names use another script. */

/** Russian Cyrillic as Latin. */
const RUSSIAN: Record<string, string> = {
	а: 'a',
	б: 'b',
	в: 'v',
	г: 'g',
	д: 'd',
	е: 'e',
	ё: 'yo',
	ж: 'zh',
	з: 'z',
	и: 'i',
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

/** Ukrainian Cyrillic as Latin: и is y, г is h, ґ is g, є/ї are ye/yi. */
const UKRAINIAN: Record<string, string> = {
	а: 'a',
	б: 'b',
	в: 'v',
	г: 'h',
	ґ: 'g',
	д: 'd',
	е: 'e',
	є: 'ye',
	ж: 'zh',
	з: 'z',
	и: 'y',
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
	ь: '',
	ю: 'yu',
	я: 'ya'
};

/** Letters only Ukrainian uses, which give the scheme away when language is unknown. */
const UKRAINIAN_ONLY = /[іїєґ]/i;

export function hasLatin(text: string): boolean {
	return /[A-Za-z]/.test(text);
}

/** The transliteration scheme: the channel's language when it says, else the letters. */
export function schemeFor(language?: string | null, text = ''): 'ru' | 'uk' {
	const lang = (language ?? '').toLowerCase();
	if (lang.startsWith('ukrain')) return 'uk';
	if (lang.startsWith('russ')) return 'ru';
	return UKRAINIAN_ONLY.test(text) ? 'uk' : 'ru';
}

/** Cyrillic in Latin letters, keeping each letter's case. */
export function transliterate(text: string, language?: string | null): string {
	const table = schemeFor(language, text) === 'uk' ? UKRAINIAN : RUSSIAN;
	return [...text]
		.map((char) => {
			const lower = char.toLowerCase();
			const mapped = table[lower];
			if (mapped == null) return char;
			if (char === lower || !mapped) return mapped;
			return mapped[0].toUpperCase() + mapped.slice(1);
		})
		.join('');
}

/**
 * The name to show next to a channel: the name itself when it is Latin, else a
 * transliteration (in the channel's language, when known), else the @handle,
 * else the name unchanged.
 */
export function displayName(
	name: string,
	username?: string | null,
	language?: string | null
): string {
	const trimmed = name.replace(/\s+/g, ' ').trim();
	if (hasLatin(trimmed)) return trimmed;
	const latin = transliterate(trimmed, language).replace(/\s+/g, ' ').trim();
	if (hasLatin(latin)) return latin;
	return username ? `@${username}` : trimmed;
}
