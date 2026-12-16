/** World Bank figures for the Intel country pages, display-only.
 *
 * Filled from the World Bank API (https://api.worldbank.org/v2) - the same
 * indicators the MNPX work reads - so every number carries its source year.
 * Regenerate with the fetch script noted in docs/agents/POWER_INDEX.md; do not
 * hand-edit the values.
 */

export type FactKey =
	| 'population'
	| 'gdpPerCapita'
	| 'militaryBurden'
	| 'armedForces'
	| 'inflation'
	| 'unemployment'
	| 'debt'
	| 'trade'
	| 'gini'
	| 'urban'
	| 'lifeExpectancy';

export interface Fact {
	value: number;
	/** The World Bank reference year, e.g. "2025". */
	year: string;
}

/** How a fact is written in the UI. */
export type FactFormat = 'count' | 'money' | 'percent' | 'years' | 'index';

export const FACT_META: Record<FactKey, { labelKey: string; format: FactFormat }> = {
	population: { labelKey: 'intelFactPopulation', format: 'count' },
	gdpPerCapita: { labelKey: 'intelFactGdpPerCapita', format: 'money' },
	militaryBurden: { labelKey: 'intelFactMilitaryBurden', format: 'percent' },
	armedForces: { labelKey: 'intelFactArmedForces', format: 'count' },
	inflation: { labelKey: 'intelFactInflation', format: 'percent' },
	unemployment: { labelKey: 'intelFactUnemployment', format: 'percent' },
	debt: { labelKey: 'intelFactDebt', format: 'percent' },
	trade: { labelKey: 'intelFactTrade', format: 'percent' },
	gini: { labelKey: 'intelFactGini', format: 'index' },
	urban: { labelKey: 'intelFactUrban', format: 'percent' },
	lifeExpectancy: { labelKey: 'intelFactLifeExpectancy', format: 'years' }
};

/** The order facts are listed in. */
export const FACT_ORDER: FactKey[] = [
	'population',
	'gdpPerCapita',
	'militaryBurden',
	'armedForces',
	'inflation',
	'unemployment',
	'debt',
	'trade',
	'gini',
	'urban',
	'lifeExpectancy'
];

/** Country ISO2 -> fact. Countries without a World Bank value are simply absent. */
export const COUNTRY_FACTS: Record<string, Partial<Record<FactKey, Fact>>> = {};

/** The facts recorded for one country, in display order. */
export function factsOf(region: string): { key: FactKey; fact: Fact }[] {
	const entry = COUNTRY_FACTS[region.toUpperCase()] ?? {};
	return FACT_ORDER.filter((key) => entry[key] != null).map((key) => ({ key, fact: entry[key]! }));
}

/** One fact as the reader sees it, in the page's locale. */
export function formatFact(value: number, format: FactFormat, locale: string): string {
	switch (format) {
		case 'count':
			return new Intl.NumberFormat(locale, {
				notation: 'compact',
				maximumFractionDigits: 1
			}).format(value);
		case 'money':
			return new Intl.NumberFormat(locale, {
				style: 'currency',
				currency: 'USD',
				maximumFractionDigits: 0
			}).format(value);
		case 'percent':
			return new Intl.NumberFormat(locale, {
				style: 'percent',
				maximumFractionDigits: 1
			}).format(value / 100);
		case 'years':
		case 'index':
			return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
	}
}
