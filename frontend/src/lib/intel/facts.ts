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
export const COUNTRY_FACTS: Record<string, Partial<Record<FactKey, Fact>>> = {
	AL: {
		population: { value: 2349580.0, year: '2025' },
		gdpPerCapita: { value: 12998.15, year: '2025' },
		inflation: { value: 2.15, year: '2025' },
		unemployment: { value: 10.93, year: '2025' },
		debt: { value: 49.96, year: '2024' },
		trade: { value: 79.61, year: '2025' },
		gini: { value: 29.4, year: '2020' },
		urban: { value: 58.87, year: '2025' },
		lifeExpectancy: { value: 79.78, year: '2024' }
	},
	AT: {
		population: { value: 9208163.0, year: '2025' },
		gdpPerCapita: { value: 62930.04, year: '2025' },
		inflation: { value: 3.53, year: '2025' },
		unemployment: { value: 5.58, year: '2025' },
		trade: { value: 107.36, year: '2025' },
		gini: { value: 31.2, year: '2023' },
		urban: { value: 69.72, year: '2025' },
		lifeExpectancy: { value: 82.0, year: '2024' }
	},
	BA: {
		population: { value: 3140095.0, year: '2025' },
		gdpPerCapita: { value: 10381.85, year: '2025' },
		inflation: { value: 3.98, year: '2025' },
		unemployment: { value: 11.04, year: '2025' },
		debt: { value: 39.74, year: '2024' },
		trade: { value: 92.4, year: '2025' },
		gini: { value: 30.3, year: '2021' },
		urban: { value: 52.69, year: '2025' },
		lifeExpectancy: { value: 78.04, year: '2024' }
	},
	BE: {
		population: { value: 11941781.0, year: '2025' },
		gdpPerCapita: { value: 60750.27, year: '2025' },
		inflation: { value: 2.47, year: '2025' },
		unemployment: { value: 5.91, year: '2025' },
		trade: { value: 152.92, year: '2025' },
		gini: { value: 26.8, year: '2023' },
		urban: { value: 87.67, year: '2025' },
		lifeExpectancy: { value: 82.3, year: '2024' }
	},
	BG: {
		population: { value: 6433302.0, year: '2025' },
		gdpPerCapita: { value: 20328.17, year: '2025' },
		inflation: { value: 4.58, year: '2025' },
		unemployment: { value: 3.54, year: '2025' },
		trade: { value: 102.72, year: '2025' },
		gini: { value: 39.5, year: '2023' },
		urban: { value: 74.17, year: '2025' },
		lifeExpectancy: { value: 75.76, year: '2024' }
	},
	CH: {
		population: { value: 9092436.0, year: '2025' },
		gdpPerCapita: { value: 114769.01, year: '2025' },
		inflation: { value: 0.15, year: '2025' },
		unemployment: { value: 4.87, year: '2025' },
		debt: { value: 22.28, year: '2024' },
		trade: { value: 147.16, year: '2025' },
		gini: { value: 33.5, year: '2023' },
		urban: { value: 85.73, year: '2025' },
		lifeExpectancy: { value: 84.41, year: '2024' }
	},
	CN: {
		population: { value: 1406585000.0, year: '2025' },
		gdpPerCapita: { value: 13861.97, year: '2025' },
		inflation: { value: 0.06, year: '2025' },
		unemployment: { value: 4.62, year: '2025' },
		trade: { value: 37.96, year: '2025' },
		gini: { value: 36.0, year: '2022' },
		urban: { value: 66.34, year: '2025' },
		lifeExpectancy: { value: 78.02, year: '2024' }
	},
	CY: {
		population: { value: 1370754.0, year: '2025' },
		gdpPerCapita: { value: 41783.09, year: '2025' },
		inflation: { value: 0.13, year: '2025' },
		unemployment: { value: 4.92, year: '2025' },
		debt: { value: 53.65, year: '1994' },
		trade: { value: 191.6, year: '2025' },
		gini: { value: 31.8, year: '2023' },
		urban: { value: 66.7, year: '2025' },
		lifeExpectancy: { value: 81.82, year: '2024' }
	},
	CZ: {
		population: { value: 10886878.0, year: '2025' },
		gdpPerCapita: { value: 35917.27, year: '2025' },
		inflation: { value: 2.46, year: '2025' },
		unemployment: { value: 2.83, year: '2025' },
		debt: { value: 14.0, year: '1994' },
		trade: { value: 128.04, year: '2025' },
		gini: { value: 25.7, year: '2023' },
		urban: { value: 72.88, year: '2025' },
		lifeExpectancy: { value: 79.98, year: '2024' }
	},
	DE: {
		population: { value: 83491249.0, year: '2025' },
		gdpPerCapita: { value: 60496.44, year: '2025' },
		inflation: { value: 2.17, year: '2025' },
		unemployment: { value: 3.71, year: '2025' },
		debt: { value: 20.85, year: '1990' },
		trade: { value: 77.97, year: '2025' },
		gini: { value: 33.7, year: '2022' },
		urban: { value: 82.14, year: '2025' },
		lifeExpectancy: { value: 80.79, year: '2024' }
	},
	DK: {
		population: { value: 6009169.0, year: '2025' },
		gdpPerCapita: { value: 76970.15, year: '2025' },
		inflation: { value: 1.89, year: '2025' },
		unemployment: { value: 5.53, year: '2025' },
		debt: { value: 75.33, year: '1994' },
		trade: { value: 127.58, year: '2025' },
		gini: { value: 29.9, year: '2023' },
		urban: { value: 88.85, year: '2025' },
		lifeExpectancy: { value: 82.25, year: '2024' }
	},
	EE: {
		population: { value: 1366475.0, year: '2025' },
		gdpPerCapita: { value: 34417.63, year: '2025' },
		inflation: { value: 4.83, year: '2025' },
		unemployment: { value: 8.31, year: '2025' },
		trade: { value: 155.33, year: '2025' },
		gini: { value: 30.7, year: '2023' },
		urban: { value: 70.72, year: '2025' },
		lifeExpectancy: { value: 79.3, year: '2024' }
	},
	ES: {
		population: { value: 49355143.0, year: '2025' },
		gdpPerCapita: { value: 38627.25, year: '2025' },
		inflation: { value: 2.67, year: '2025' },
		unemployment: { value: 10.38, year: '2025' },
		debt: { value: 105.64, year: '2024' },
		trade: { value: 69.1, year: '2025' },
		gini: { value: 33.4, year: '2023' },
		urban: { value: 80.51, year: '2025' },
		lifeExpectancy: { value: 83.89, year: '2024' }
	},
	FI: {
		population: { value: 5646436.0, year: '2025' },
		gdpPerCapita: { value: 56148.58, year: '2025' },
		inflation: { value: 0.33, year: '2025' },
		unemployment: { value: 9.46, year: '2025' },
		debt: { value: 58.31, year: '1994' },
		trade: { value: 84.19, year: '2025' },
		gini: { value: 27.4, year: '2023' },
		urban: { value: 74.52, year: '2025' },
		lifeExpectancy: { value: 82.34, year: '2024' }
	},
	FR: {
		population: { value: 68720337.0, year: '2025' },
		gdpPerCapita: { value: 48985.73, year: '2025' },
		inflation: { value: 0.94, year: '2025' },
		unemployment: { value: 7.54, year: '2025' },
		trade: { value: 67.97, year: '2025' },
		gini: { value: 31.8, year: '2023' },
		urban: { value: 78.84, year: '2025' },
		lifeExpectancy: { value: 82.98, year: '2024' }
	},
	GB: {
		population: { value: 69487000.0, year: '2025' },
		gdpPerCapita: { value: 57601.96, year: '2025' },
		inflation: { value: 3.88, year: '2025' },
		unemployment: { value: 4.75, year: '2025' },
		debt: { value: 130.74, year: '2024' },
		trade: { value: 61.28, year: '2025' },
		gini: { value: 32.4, year: '2021' },
		urban: { value: 83.32, year: '2025' },
		lifeExpectancy: { value: 81.39, year: '2024' }
	},
	GR: {
		population: { value: 10413962.0, year: '2025' },
		gdpPerCapita: { value: 26948.01, year: '2025' },
		inflation: { value: 2.48, year: '2025' },
		unemployment: { value: 8.54, year: '2025' },
		trade: { value: 83.45, year: '2025' },
		gini: { value: 33.4, year: '2023' },
		urban: { value: 79.22, year: '2025' },
		lifeExpectancy: { value: 81.84, year: '2024' }
	},
	HR: {
		population: { value: 3876200.0, year: '2025' },
		gdpPerCapita: { value: 27103.91, year: '2025' },
		inflation: { value: 3.69, year: '2025' },
		unemployment: { value: 5.0, year: '2025' },
		trade: { value: 101.44, year: '2025' },
		gini: { value: 30.1, year: '2023' },
		urban: { value: 57.81, year: '2025' },
		lifeExpectancy: { value: 78.93, year: '2024' }
	},
	HU: {
		population: { value: 9514251.0, year: '2025' },
		gdpPerCapita: { value: 25907.47, year: '2025' },
		inflation: { value: 4.41, year: '2025' },
		unemployment: { value: 4.52, year: '2025' },
		debt: { value: 81.99, year: '2024' },
		trade: { value: 140.78, year: '2025' },
		gini: { value: 30.6, year: '2017' },
		urban: { value: 70.69, year: '2025' },
		lifeExpectancy: { value: 76.72, year: '2024' }
	},
	IE: {
		population: { value: 5484367.0, year: '2025' },
		gdpPerCapita: { value: 131592.46, year: '2025' },
		inflation: { value: 2.21, year: '2025' },
		unemployment: { value: 4.63, year: '2025' },
		trade: { value: 256.21, year: '2025' },
		gini: { value: 29.0, year: '2023' },
		urban: { value: 64.59, year: '2025' },
		lifeExpectancy: { value: 83.01, year: '2024' }
	},
	IL: {
		population: { value: 10122800.0, year: '2025' },
		gdpPerCapita: { value: 60336.85, year: '2025' },
		inflation: { value: 3.04, year: '2025' },
		unemployment: { value: 3.49, year: '2025' },
		debt: { value: 88.31, year: '1999' },
		trade: { value: 53.7, year: '2025' },
		gini: { value: 38.3, year: '2022' },
		urban: { value: 91.58, year: '2025' },
		lifeExpectancy: { value: 83.2, year: '2024' }
	},
	IN: {
		population: { value: 1463865525.0, year: '2025' },
		gdpPerCapita: { value: 2702.48, year: '2025' },
		inflation: { value: 2.4, year: '2025' },
		unemployment: { value: 4.22, year: '2025' },
		debt: { value: 46.52, year: '2018' },
		trade: { value: 46.67, year: '2025' },
		gini: { value: 23.0, year: '2023' },
		urban: { value: 35.69, year: '2025' },
		lifeExpectancy: { value: 72.23, year: '2024' }
	},
	IT: {
		population: { value: 58915656.0, year: '2025' },
		gdpPerCapita: { value: 43308.64, year: '2025' },
		inflation: { value: 1.53, year: '2025' },
		unemployment: { value: 6.39, year: '2025' },
		debt: { value: 77.29, year: '1992' },
		trade: { value: 61.83, year: '2025' },
		gini: { value: 34.3, year: '2023' },
		urban: { value: 69.68, year: '2025' },
		lifeExpectancy: { value: 83.95, year: '2024' }
	},
	JP: {
		population: { value: 123366734.0, year: '2025' },
		gdpPerCapita: { value: 35951.04, year: '2025' },
		inflation: { value: 3.17, year: '2025' },
		unemployment: { value: 2.45, year: '2025' },
		trade: { value: 44.85, year: '2024' },
		gini: { value: 32.3, year: '2020' },
		urban: { value: 92.3, year: '2025' },
		lifeExpectancy: { value: 84.04, year: '2024' }
	},
	KR: {
		population: { value: 51684564.0, year: '2025' },
		gdpPerCapita: { value: 36226.97, year: '2025' },
		inflation: { value: 2.12, year: '2025' },
		unemployment: { value: 2.68, year: '2025' },
		debt: { value: 47.81, year: '2024' },
		trade: { value: 86.51, year: '2025' },
		gini: { value: 32.9, year: '2021' },
		urban: { value: 81.17, year: '2025' },
		lifeExpectancy: { value: 83.63, year: '2024' }
	},
	LT: {
		population: { value: 2888774.0, year: '2025' },
		gdpPerCapita: { value: 32958.67, year: '2025' },
		inflation: { value: 3.79, year: '2025' },
		unemployment: { value: 6.73, year: '2025' },
		trade: { value: 139.74, year: '2025' },
		gini: { value: 36.0, year: '2023' },
		urban: { value: 69.08, year: '2025' },
		lifeExpectancy: { value: 77.2, year: '2024' }
	},
	LU: {
		population: { value: 686970.0, year: '2025' },
		gdpPerCapita: { value: 147252.18, year: '2025' },
		inflation: { value: 2.26, year: '2025' },
		unemployment: { value: 6.34, year: '2025' },
		debt: { value: 2.9, year: '1993' },
		trade: { value: 349.89, year: '2025' },
		gini: { value: 33.6, year: '2023' },
		urban: { value: 94.88, year: '2025' },
		lifeExpectancy: { value: 83.2, year: '2024' }
	},
	LV: {
		population: { value: 1847785.0, year: '2025' },
		gdpPerCapita: { value: 26311.97, year: '2025' },
		inflation: { value: 3.75, year: '2025' },
		unemployment: { value: 6.57, year: '2025' },
		debt: { value: 7.45, year: '1994' },
		trade: { value: 126.93, year: '2025' },
		gini: { value: 34.0, year: '2023' },
		urban: { value: 68.63, year: '2025' },
		lifeExpectancy: { value: 76.43, year: '2024' }
	},
	ME: {
		population: { value: 623129.0, year: '2025' },
		gdpPerCapita: { value: 14816.84, year: '2025' },
		inflation: { value: 3.9, year: '2025' },
		unemployment: { value: 13.57, year: '2025' },
		trade: { value: 105.21, year: '2025' },
		gini: { value: 34.3, year: '2021' },
		urban: { value: 65.61, year: '2025' },
		lifeExpectancy: { value: 77.89, year: '2024' }
	},
	MK: {
		population: { value: 1820909.0, year: '2025' },
		gdpPerCapita: { value: 10489.93, year: '2025' },
		inflation: { value: 4.07, year: '2025' },
		unemployment: { value: 12.26, year: '2025' },
		trade: { value: 133.26, year: '2025' },
		gini: { value: 33.5, year: '2019' },
		urban: { value: 62.89, year: '2025' },
		lifeExpectancy: { value: 76.62, year: '2024' }
	},
	MT: {
		population: { value: 579704.0, year: '2025' },
		gdpPerCapita: { value: 47906.9, year: '2025' },
		inflation: { value: 2.36, year: '2025' },
		unemployment: { value: 2.9, year: '2025' },
		debt: { value: 29.97, year: '1994' },
		trade: { value: 241.53, year: '2025' },
		gini: { value: 31.8, year: '2023' },
		urban: { value: 95.68, year: '2025' },
		lifeExpectancy: { value: 82.96, year: '2024' }
	},
	NL: {
		population: { value: 18087633.0, year: '2025' },
		gdpPerCapita: { value: 73683.92, year: '2025' },
		inflation: { value: 3.2, year: '2025' },
		unemployment: { value: 3.87, year: '2025' },
		debt: { value: 54.21, year: '1994' },
		trade: { value: 152.73, year: '2025' },
		gini: { value: 25.7, year: '2021' },
		urban: { value: 95.94, year: '2025' },
		lifeExpectancy: { value: 81.97, year: '2024' }
	},
	NO: {
		population: { value: 5610870.0, year: '2025' },
		gdpPerCapita: { value: 94594.19, year: '2025' },
		inflation: { value: 3.04, year: '2025' },
		unemployment: { value: 4.64, year: '2025' },
		debt: { value: 30.95, year: '1994' },
		trade: { value: 79.05, year: '2025' },
		gini: { value: 26.5, year: '2023' },
		urban: { value: 83.57, year: '2025' },
		lifeExpectancy: { value: 83.16, year: '2024' }
	},
	PL: {
		population: { value: 36435861.0, year: '2025' },
		gdpPerCapita: { value: 28419.58, year: '2025' },
		inflation: { value: 3.81, year: '2025' },
		unemployment: { value: 2.98, year: '2025' },
		debt: { value: 60.45, year: '1994' },
		trade: { value: 97.26, year: '2025' },
		gini: { value: 28.5, year: '2023' },
		urban: { value: 60.09, year: '2025' },
		lifeExpectancy: { value: 78.41, year: '2024' }
	},
	PT: {
		population: { value: 10804871.0, year: '2025' },
		gdpPerCapita: { value: 32081.81, year: '2025' },
		inflation: { value: 2.34, year: '2025' },
		unemployment: { value: 6.16, year: '2025' },
		debt: { value: 5.66, year: '1994' },
		trade: { value: 86.06, year: '2025' },
		gini: { value: 33.9, year: '2023' },
		urban: { value: 61.5, year: '2025' },
		lifeExpectancy: { value: 82.38, year: '2024' }
	},
	RO: {
		population: { value: 19020271.0, year: '2025' },
		gdpPerCapita: { value: 22537.95, year: '2025' },
		inflation: { value: 7.19, year: '2025' },
		unemployment: { value: 5.99, year: '2025' },
		trade: { value: 75.46, year: '2025' },
		gini: { value: 29.8, year: '2023' },
		urban: { value: 52.17, year: '2025' },
		lifeExpectancy: { value: 76.46, year: '2024' }
	},
	RS: {
		population: { value: 6549143.0, year: '2025' },
		gdpPerCapita: { value: 15262.05, year: '2025' },
		inflation: { value: 3.89, year: '2025' },
		unemployment: { value: 7.12, year: '2025' },
		trade: { value: 111.35, year: '2025' },
		gini: { value: 32.8, year: '2023' },
		urban: { value: 62.64, year: '2025' },
		lifeExpectancy: { value: 75.97, year: '2024' }
	},
	RU: {
		population: { value: 143513328.0, year: '2025' },
		gdpPerCapita: { value: 17546.61, year: '2025' },
		inflation: { value: 8.72, year: '2025' },
		unemployment: { value: 2.13, year: '2025' },
		debt: { value: 17.85, year: '2024' },
		trade: { value: 33.71, year: '2025' },
		gini: { value: 33.0, year: '2023' },
		urban: { value: 75.25, year: '2025' },
		lifeExpectancy: { value: 73.44, year: '2024' }
	},
	SA: {
		population: { value: 36973555.0, year: '2025' },
		gdpPerCapita: { value: 34536.66, year: '2025' },
		inflation: { value: 2.04, year: '2025' },
		unemployment: { value: 3.04, year: '2025' },
		trade: { value: 57.99, year: '2025' },
		urban: { value: 84.61, year: '2025' },
		lifeExpectancy: { value: 78.98, year: '2024' }
	},
	SE: {
		population: { value: 10596620.0, year: '2025' },
		gdpPerCapita: { value: 63133.21, year: '2025' },
		inflation: { value: 0.68, year: '2025' },
		unemployment: { value: 8.69, year: '2025' },
		trade: { value: 102.88, year: '2025' },
		gini: { value: 29.3, year: '2023' },
		urban: { value: 89.08, year: '2025' },
		lifeExpectancy: { value: 84.06, year: '2024' }
	},
	SI: {
		population: { value: 2130986.0, year: '2025' },
		gdpPerCapita: { value: 37376.22, year: '2025' },
		inflation: { value: 2.37, year: '2025' },
		unemployment: { value: 3.17, year: '2025' },
		debt: { value: 16.24, year: '1994' },
		trade: { value: 150.48, year: '2025' },
		gini: { value: 24.7, year: '2023' },
		urban: { value: 55.99, year: '2025' },
		lifeExpectancy: { value: 82.29, year: '2024' }
	},
	SK: {
		population: { value: 5413813.0, year: '2025' },
		gdpPerCapita: { value: 28543.67, year: '2025' },
		inflation: { value: 4.0, year: '2025' },
		unemployment: { value: 5.36, year: '2025' },
		trade: { value: 170.34, year: '2025' },
		gini: { value: 23.8, year: '2023' },
		urban: { value: 53.19, year: '2025' },
		lifeExpectancy: { value: 78.37, year: '2024' }
	},
	TR: {
		population: { value: 85878556.0, year: '2025' },
		gdpPerCapita: { value: 18599.44, year: '2025' },
		inflation: { value: 34.88, year: '2025' },
		unemployment: { value: 8.52, year: '2025' },
		debt: { value: 25.51, year: '2024' },
		trade: { value: 49.75, year: '2025' },
		gini: { value: 43.7, year: '2023' },
		urban: { value: 89.49, year: '2025' },
		lifeExpectancy: { value: 77.42, year: '2024' }
	},
	UA: {
		population: { value: 38980376.0, year: '2025' },
		gdpPerCapita: { value: 5865.88, year: '2025' },
		inflation: { value: 12.73, year: '2025' },
		unemployment: { value: 9.83, year: '2021' },
		debt: { value: 58.72, year: '2020' },
		trade: { value: 77.18, year: '2025' },
		gini: { value: 25.6, year: '2020' },
		urban: { value: 69.6, year: '2025' },
		lifeExpectancy: { value: 74.69, year: '2024' }
	},
	US: {
		population: { value: 341784857.0, year: '2025' },
		gdpPerCapita: { value: 90026.52, year: '2025' },
		inflation: { value: 2.95, year: '2024' },
		unemployment: { value: 4.2, year: '2025' },
		debt: { value: 115.79, year: '2024' },
		trade: { value: 25.02, year: '2024' },
		gini: { value: 41.8, year: '2024' },
		urban: { value: 80.19, year: '2025' },
		lifeExpectancy: { value: 78.89, year: '2024' }
	}
};

/** The facts recorded for one country, in display order. */
export function factsOf(region: string): { key: FactKey; fact: Fact }[] {
	const entry = COUNTRY_FACTS[region.toUpperCase()] ?? {};
	return FACT_ORDER.filter((key) => entry[key] != null).map((key) => ({ key, fact: entry[key]! }));
}

/** One fact as the reader sees it, in the page's locale. */
export function formatFact(value: number, format: FactFormat, locale: string): string {
	const options: Intl.NumberFormatOptions =
		format === 'count'
			? { notation: 'compact', maximumFractionDigits: 1 }
			: format === 'money'
				? { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }
				: format === 'percent'
					? { style: 'percent', maximumFractionDigits: 1 }
					: { maximumFractionDigits: 1 };
	return factFormat(locale, options).format(format === 'percent' ? value / 100 : value);
}

// Fact cards format many values per page; the formatter only depends on the
// locale and the fixed option sets above.
const factFormats = new Map<string, Intl.NumberFormat>();

function factFormat(locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
	const key = `${locale}:${JSON.stringify(options)}`;
	let format = factFormats.get(key);
	if (!format) {
		format = new Intl.NumberFormat(locale, options);
		factFormats.set(key, format);
	}
	return format;
}
