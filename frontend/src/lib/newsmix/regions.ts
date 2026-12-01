/** Regions are stored as flag emoji (the channel's `bias`). Flags turn into
 * ISO codes and from there into a localised country name, so no region list
 * has to be translated by hand. Anything else is shown as stored. */

const REGIONAL_A = 0x1f1e6;

/** "🇺🇦" → "UA"; null for anything that is not exactly one flag. */
export function flagToCode(value: string | null | undefined): string | null {
	const points = [...(value ?? '').trim()].map((char) => char.codePointAt(0) ?? 0);
	if (points.length !== 2) return null;
	if (!points.every((point) => point >= REGIONAL_A && point < REGIONAL_A + 26)) return null;
	return String.fromCharCode(...points.map((point) => point - REGIONAL_A + 65));
}

const names = new Map<string, Intl.DisplayNames | null>();

function displayNames(locale: string): Intl.DisplayNames | null {
	if (!names.has(locale)) {
		try {
			names.set(locale, new Intl.DisplayNames([locale], { type: 'region' }));
		} catch {
			names.set(locale, null);
		}
	}
	return names.get(locale) ?? null;
}

/** A readable region name in `locale`, e.g. "Ukraine" for "🇺🇦". */
export function regionName(value: string | null | undefined, locale: string): string {
	const raw = (value ?? '').trim();
	const code = flagToCode(raw);
	if (!code) return raw;
	return displayNames(locale)?.of(code) ?? raw;
}

/** The flag for a region, if it is stored as one. */
export function regionFlag(value: string | null | undefined): string | null {
	return flagToCode(value) ? (value ?? '').trim() : null;
}

/** Regions offered when submitting or editing a channel. */
export const REGION_CHOICES = ['🇺🇦', '🇷🇺', '🇬🇧', '🇯🇵', '🇨🇦'] as const;
