/** Regions are stored as flag emoji (the channel's `bias`). Flags turn into
 * ISO codes and from there into a localised country name, so no region list
 * has to be translated by hand. Anything else is shown as stored.
 *
 * A channel can be filed under several countries: `bias` then holds several
 * flags in a row, e.g. "🇸🇩🇷🇺" for Sudan and Russia. The first country is the
 * primary one: it colours the channel in the network and leads every list.
 * Statistics and filters count a channel once for each of its countries.
 * The data API reads `bias` the same way (backend/crates/data-api/src/bias.rs). */

const REGIONAL_A = 0x1f1e6;

const isRegional = (point: number) => point >= REGIONAL_A && point < REGIONAL_A + 26;

/** Two ASCII letters, e.g. "UA": an ISO 3166-1 alpha-2 country code. */
const isCode = (value: string) => /^[A-Za-z]{2}$/.test(value);

/** "🇺🇦" → "UA"; null for anything that is not exactly one flag. */
export function flagToCode(value: string | null | undefined): string | null {
	const points = [...(value ?? '').trim()].map((char) => char.codePointAt(0) ?? 0);
	if (points.length !== 2) return null;
	if (!points.every(isRegional)) return null;
	return String.fromCharCode(...points.map((point) => point - REGIONAL_A + 65));
}

/**
 * The countries in a stored `bias`, in order and without duplicates: "🇸🇩🇷🇺" →
 * ["🇸🇩", "🇷🇺"]. Flags are read two symbols at a time from the start, so the
 * symbols of two neighbouring flags never form a third. Plain ISO codes are
 * accepted too and uppercased ("ua, ru" → ["UA", "RU"]). A value without any
 * flag or code (legacy free text) is kept whole as a single entry.
 */
export function parseBias(value: string | null | undefined): string[] {
	const raw = (value ?? '').trim();
	const symbols = [...raw].filter((char) => isRegional(char.codePointAt(0) ?? 0));
	if (symbols.length < 2) {
		if (!raw) return [];
		const tokens = raw.split(/[,;\s]+/).filter(Boolean);
		if (tokens.length > 1 || isCode(tokens[0] ?? '')) {
			return [...new Set(tokens.map((token) => (isCode(token) ? token.toUpperCase() : token)))];
		}
		return [raw];
	}
	const countries: string[] = [];
	for (let i = 0; i + 1 < symbols.length; i += 2) {
		const flag = symbols[i] + symbols[i + 1];
		if (!countries.includes(flag)) countries.push(flag);
	}
	return countries;
}

/** The stored form of a list of countries: the flags in a row. */
export function joinBias(countries: string[]): string {
	return [...new Set(countries.map((country) => country.trim()).filter(Boolean))].join('');
}

/** The primary (first) country of a stored `bias`, or null. */
export function primaryRegion(value: string | null | undefined): string | null {
	return parseBias(value)[0] ?? null;
}

/** True when the stored `bias` includes `country`. */
export function hasRegion(value: string | null | undefined, country: string): boolean {
	return parseBias(value).includes(country.trim());
}

/** The ISO codes of a stored `bias`, read like the data API does (backend
 * `bias.rs`): flags turn into codes, plain code tokens are uppercased, free
 * text stays as stored. Use this to match a region given as an ISO code. */
export function regionCodes(value: string | null | undefined): string[] {
	return parseBias(value).map(
		(entry) => flagToCode(entry) ?? (isCode(entry) ? entry.toUpperCase() : entry)
	);
}

/** The countries in a stored list, as canonical ISO codes in order and without duplicates.
 * Flags and codes of the same country become one entry; legacy free text stays as stored. */
export function regionCodeList(values: readonly (string | null | undefined)[]): string[] {
	const out: string[] = [];
	for (const value of values) {
		for (const code of regionCodes(value)) {
			if (!out.includes(code)) out.push(code);
		}
	}
	return out;
}

/** The canonical stored form of a `bias`: ISO codes separated by spaces, in order and
 * without duplicates. Legacy free text is kept whole, just as the data API reads it. */
export function canonicalBias(value: string | null | undefined): string {
	return regionCodes(value).join(' ');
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

function countryName(value: string, locale: string): string {
	const code = flagToCode(value) ?? (isCode(value) ? value.toUpperCase() : null);
	if (!code) return value;
	return displayNames(locale)?.of(code) ?? value;
}

/** A readable region name in `locale`, e.g. "Ukraine" for "🇺🇦" and
 * "Sudan / Russia" for "🇸🇩🇷🇺". */
export function regionName(value: string | null | undefined, locale: string): string {
	return parseBias(value)
		.map((country) => countryName(country, locale))
		.join(' / ');
}

/** The flag(s) for a region, whether it is stored as flags or ISO codes. */
export function regionFlag(value: string | null | undefined): string | null {
	const countries = parseBias(value);
	if (!countries.length) return null;
	const flags = countries.map((country) => {
		const code = flagToCode(country) ?? (isCode(country) ? country.toUpperCase() : null);
		return code ? codeToFlag(code) : null;
	});
	return flags.every((flag): flag is string => !!flag) ? flags.join('') : null;
}

/** Regions offered when submitting or editing a channel. */
export const REGION_CHOICES = ['🇺🇦', '🇷🇺', '🇬🇧', '🇯🇵', '🇨🇦'] as const;

/** "UA" → "🇺🇦". */
export function codeToFlag(code: string): string {
	return String.fromCodePoint(
		...code
			.toUpperCase()
			.split('')
			.map((char) => REGIONAL_A + char.charCodeAt(0) - 65)
	);
}

/** ISO 3166-1 alpha-2 codes (plus Kosovo), the countries a channel can be filed under. */
export const COUNTRY_CODES = (
	'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS ' +
	'BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE ' +
	'EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM ' +
	'HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC ' +
	'LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA ' +
	'NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW ' +
	'SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO ' +
	'TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'
).split(' ');

/** Whether a code is a country we know (ISO 3166-1 alpha-2, plus Kosovo). */
export const isCountryCode = (code: string) => COUNTRY_CODES.includes(code.toUpperCase());

export interface RegionOption {
	value: string;
	label: string;
	icon?: string;
	group: 'suggested' | 'all';
	keywords: string;
}

/**
 * Every country as a pickable region: the usual choices first ("suggested"), then all
 * others sorted by their name in `locale`. Stored values that are not flags are kept.
 * English names and ISO codes are searchable in every language.
 */
export function regionOptions(locale: string, current?: string | null): RegionOption[] {
	const option = (value: string, group: RegionOption['group']): RegionOption => {
		const code = flagToCode(value);
		return {
			value,
			label: regionName(value, locale),
			icon: code ? value : undefined,
			group,
			keywords: code ? `${code} ${regionName(value, 'en')}` : ''
		};
	};
	const suggested: string[] = [...REGION_CHOICES];
	for (const country of parseBias(current)) {
		if (!flagToCode(country) && !suggested.includes(country)) suggested.push(country);
	}
	const rest = COUNTRY_CODES.map(codeToFlag)
		.filter((flag) => !suggested.includes(flag))
		.map((flag) => option(flag, 'all'))
		.sort((a, b) => a.label.localeCompare(b.label, locale));
	return [...suggested.map((value) => option(value, 'suggested')), ...rest];
}
