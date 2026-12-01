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
const COUNTRY_CODES = (
	'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS ' +
	'BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE ' +
	'EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM ' +
	'HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC ' +
	'LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA ' +
	'NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW ' +
	'SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO ' +
	'TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'
).split(' ');

export interface RegionOption {
	value: string;
	label: string;
	icon?: string;
	group: 'suggested' | 'all';
	keywords: string;
}

/**
 * Every country as a pickable region: the usual choices first ("suggested"), then all
 * others sorted by their name in `locale`. A stored value that is not a flag is kept.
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
	const raw = (current ?? '').trim();
	if (raw && !flagToCode(raw)) suggested.push(raw);
	const rest = COUNTRY_CODES.map(codeToFlag)
		.filter((flag) => !suggested.includes(flag))
		.map((flag) => option(flag, 'all'))
		.sort((a, b) => a.label.localeCompare(b.label, locale));
	return [...suggested.map((value) => option(value, 'suggested')), ...rest];
}
