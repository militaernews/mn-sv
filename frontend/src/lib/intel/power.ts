/** The MNPX power index: composite scores from published hard-power figures. */

export interface PowerFigures {
	/** Defence spending, USD bn (SIPRI 2025). */
	spend: number;
	/** Active personnel (IISS Military Balance 2024; estimates outside Europe). */
	personnel: number;
	/** Share of global arms exports, % (SIPRI 2021-25). */
	exports: number;
	/** Technology rubric 0-100 (100 full-spectrum indigenous). */
	tech: number;
	/** GDP, USD trillion (external estimate, not from the attached sources). */
	gdp: number;
	/** Strategic position rubric 0-100 (100 superpower). */
	strategy: number;
	/** Gross government debt, % of GDP (estimate). */
	debt?: number;
	/** Trade balance, % of GDP, positive is a surplus (estimate). */
	trade?: number;
	/** Gini coefficient, 0-100, higher is more unequal (estimate). */
	gini?: number;
	/** Press freedom score, 0-100, higher is freer (estimate). */
	press?: number;
}

export type PowerPillar =
	| 'outlays'
	| 'forces'
	| 'exports'
	| 'tech'
	| 'economy'
	| 'fiscal'
	| 'society'
	| 'press'
	| 'strategy';

export const POWER_WEIGHTS: Record<PowerPillar, number> = {
	outlays: 0.22,
	forces: 0.08,
	exports: 0.12,
	tech: 0.12,
	economy: 0.15,
	fiscal: 0.1,
	society: 0.06,
	press: 0.06,
	strategy: 0.09
};

/**
 * The figures behind MNPX, by ISO country code. Spending and export shares
 * come from SIPRI, European personnel from the IISS Military Balance; GDP,
 * debt, trade, Gini, press freedom, personnel elsewhere and the rubrics are
 * estimates. Missing optional figures simply leave their pillar out.
 */
export const POWER_DATA: Record<string, PowerFigures> = {
	// The worked example of docs/agents/POWER_INDEX.md.
	DE: {
		spend: 114,
		personnel: 181_000,
		exports: 5.7,
		tech: 65,
		gdp: 5.05,
		strategy: 60,
		debt: 20.85,
		trade: 2.21,
		gini: 33.7,
		press: 82
	},
	US: {
		spend: 954,
		personnel: 1_320_000,
		exports: 42,
		tech: 100,
		gdp: 30.77,
		strategy: 100,
		debt: 115.79,
		trade: -3.07,
		gini: 41.8,
		press: 68
	},
	CN: {
		spend: 336,
		personnel: 2_000_000,
		exports: 5.6,
		tech: 85,
		gdp: 19.5,
		strategy: 85,
		trade: 4.19,
		gini: 36.0,
		press: 20
	},
	RU: {
		spend: 190,
		personnel: 1_100_000,
		exports: 6.8,
		tech: 65,
		gdp: 2.56,
		strategy: 90,
		debt: 17.85,
		trade: 2.7,
		gini: 33.0,
		press: 25
	},
	FR: {
		spend: 68,
		personnel: 203_850,
		exports: 9.8,
		tech: 72,
		gdp: 3.37,
		strategy: 78,
		trade: -0.48,
		gini: 31.8,
		press: 75
	},
	GB: {
		spend: 89,
		personnel: 144_400,
		exports: 3.4,
		tech: 70,
		gdp: 4.0,
		strategy: 75,
		debt: 130.74,
		trade: -1.3,
		gini: 32.4,
		press: 75
	},
	IT: {
		spend: 48.1,
		personnel: 160_900,
		exports: 5.1,
		tech: 55,
		gdp: 2.55,
		strategy: 55,
		debt: 77.29,
		trade: 1.43,
		gini: 34.3,
		press: 70
	},
	PL: {
		spend: 46.8,
		personnel: 100_450,
		exports: 3,
		tech: 35,
		gdp: 1.04,
		strategy: 45,
		debt: 60.45,
		trade: 2.73,
		gini: 28.5,
		press: 70
	},
	// Wartime figures are rough: spending is SIPRI's bracketed value, the rest estimates.
	UA: {
		spend: 84.1,
		personnel: 700_000,
		exports: 0.5,
		tech: 45,
		gdp: 0.21,
		strategy: 40,
		debt: 58.72,
		trade: -26.51,
		gini: 25.6,
		press: 55
	},
	// Further SIPRI spenders and suppliers, with the IISS European personnel counts.
	IN: {
		spend: 92.1,
		personnel: 1_450_000,
		exports: 0.3,
		tech: 55,
		gdp: 3.96,
		strategy: 65,
		debt: 46.52,
		trade: -2.25,
		gini: 23.0,
		press: 35
	},
	JP: {
		spend: 62.2,
		personnel: 247_000,
		exports: 0.5,
		tech: 80,
		gdp: 4.44,
		strategy: 65,
		trade: -0.89,
		gini: 32.3,
		press: 65
	},
	KR: {
		spend: 47.8,
		personnel: 500_000,
		exports: 3,
		tech: 75,
		gdp: 1.87,
		strategy: 55,
		debt: 47.81,
		trade: 5.47,
		gini: 32.9,
		press: 65
	},
	IL: {
		spend: 48.3,
		personnel: 170_000,
		exports: 4.4,
		tech: 85,
		gdp: 0.61,
		strategy: 70,
		debt: 88.31,
		trade: 2.64,
		gini: 38.3,
		press: 45
	},
	SA: {
		spend: 83.2,
		personnel: 257_000,
		exports: 0.1,
		tech: 25,
		gdp: 1.28,
		strategy: 50,
		trade: 1.74,
		gini: 45,
		press: 25
	},
	ES: {
		spend: 40.2,
		personnel: 124_150,
		exports: 2.3,
		tech: 45,
		gdp: 1.91,
		strategy: 50,
		debt: 105.64,
		trade: 3.85,
		gini: 33.4,
		press: 70
	},
	TR: {
		spend: 25,
		personnel: 355_200,
		exports: 1.1,
		tech: 55,
		gdp: 1.6,
		strategy: 60,
		debt: 25.51,
		trade: -0.25,
		gini: 43.7,
		press: 30
	},
	GR: {
		spend: 7.35,
		personnel: 132_200,
		exports: 0.2,
		tech: 35,
		gdp: 0.28,
		strategy: 45,
		gini: 33.4,
		trade: -4.53
	},
	RO: {
		spend: 8.55,
		personnel: 69_900,
		exports: 0.1,
		tech: 25,
		gdp: 0.43,
		strategy: 40,
		gini: 29.8,
		trade: -5.05
	},
	BG: {
		spend: 1.66,
		personnel: 36_950,
		exports: 0.1,
		tech: 20,
		gdp: 0.13,
		strategy: 30,
		gini: 39.5,
		trade: -1.03
	},
	// The rest of the IISS Europe budget table (2023 spending); other fields are estimates.
	AT: {
		spend: 4.44,
		personnel: 21_000,
		exports: 0.1,
		tech: 30,
		gdp: 0.58,
		strategy: 30,
		gini: 31.2,
		trade: 2.39
	},
	BE: {
		spend: 5.57,
		personnel: 26_000,
		exports: 0.2,
		tech: 30,
		gdp: 0.73,
		strategy: 35,
		gini: 26.8,
		trade: -2.02
	},
	HR: {
		spend: 1.13,
		personnel: 16_000,
		exports: 0,
		tech: 20,
		gdp: 0.11,
		strategy: 30,
		gini: 30.1,
		trade: -5.53
	},
	CY: {
		spend: 0.57,
		personnel: 12_000,
		exports: 0,
		tech: 15,
		gdp: 0.04,
		strategy: 25,
		gini: 31.8,
		trade: 7.09,
		debt: 53.65
	},
	CZ: {
		spend: 5.1,
		personnel: 28_000,
		exports: 0.3,
		tech: 35,
		gdp: 0.39,
		strategy: 40,
		gini: 25.7,
		trade: 5.85,
		debt: 14.0
	},
	DK: {
		spend: 5.29,
		personnel: 20_000,
		exports: 0.1,
		tech: 40,
		gdp: 0.46,
		strategy: 50,
		gini: 29.9,
		trade: 10.83,
		debt: 75.33
	},
	EE: {
		spend: 1.2,
		personnel: 7_700,
		exports: 0,
		tech: 25,
		gdp: 0.05,
		strategy: 35,
		gini: 30.7,
		trade: 1.08
	},
	FI: {
		spend: 6.64,
		personnel: 24_000,
		exports: 0.1,
		tech: 45,
		gdp: 0.32,
		strategy: 50,
		gini: 27.4,
		trade: 1.5,
		debt: 58.31
	},
	HU: {
		spend: 4.01,
		personnel: 41_000,
		exports: 0,
		tech: 25,
		gdp: 0.25,
		strategy: 35,
		gini: 30.6,
		trade: 4.48,
		debt: 81.99
	},
	IE: {
		spend: 1.28,
		personnel: 8_000,
		exports: 0,
		tech: 20,
		gdp: 0.72,
		strategy: 15,
		gini: 29.0,
		trade: 37.52
	},
	LV: {
		spend: 1.06,
		personnel: 17_000,
		exports: 0,
		tech: 20,
		gdp: 0.05,
		strategy: 30,
		gini: 34.0,
		trade: -5.59,
		debt: 7.45
	},
	LT: {
		spend: 2.05,
		personnel: 23_000,
		exports: 0,
		tech: 25,
		gdp: 0.1,
		strategy: 35,
		gini: 36.0,
		trade: 2.8
	},
	LU: {
		spend: 1.19,
		personnel: 1_000,
		exports: 0,
		tech: 10,
		gdp: 0.1,
		strategy: 20,
		gini: 33.6,
		trade: 31.16,
		debt: 2.9
	},
	NL: {
		spend: 16.77,
		personnel: 35_000,
		exports: 1,
		tech: 50,
		gdp: 1.33,
		strategy: 55,
		gini: 25.7,
		trade: 10.48,
		debt: 54.21
	},
	NO: {
		spend: 7.28,
		personnel: 26_000,
		exports: 0.4,
		tech: 45,
		gdp: 0.53,
		strategy: 55,
		gini: 26.5,
		trade: 11.69,
		debt: 30.95
	},
	PT: {
		spend: 2.81,
		personnel: 27_000,
		exports: 0.2,
		tech: 30,
		gdp: 0.35,
		strategy: 35,
		gini: 33.9,
		trade: 0.74,
		debt: 5.66
	},
	RS: {
		spend: 1.49,
		personnel: 28_000,
		exports: 0.1,
		tech: 25,
		gdp: 0.1,
		strategy: 30,
		gini: 32.8,
		trade: -4.24
	},
	SK: {
		spend: 2.67,
		personnel: 19_000,
		exports: 0,
		tech: 25,
		gdp: 0.15,
		strategy: 30,
		gini: 23.8,
		trade: -0.15
	},
	SI: {
		spend: 1.02,
		personnel: 7_000,
		exports: 0,
		tech: 20,
		gdp: 0.08,
		strategy: 30,
		gini: 24.7,
		trade: 5.44,
		debt: 16.24
	},
	SE: {
		spend: 9.22,
		personnel: 24_000,
		exports: 0.5,
		tech: 55,
		gdp: 0.67,
		strategy: 55,
		gini: 29.3,
		trade: 2.54
	},
	CH: {
		spend: 5.95,
		personnel: 21_000,
		exports: 0.2,
		tech: 45,
		gdp: 1.04,
		strategy: 30,
		gini: 33.5,
		trade: 8.94,
		debt: 22.28
	},
	AL: {
		spend: 0.4,
		personnel: 6_600,
		exports: 0,
		tech: 15,
		gdp: 0.03,
		strategy: 25,
		gini: 29.4,
		trade: -5.51,
		debt: 49.96
	},
	BA: {
		spend: 0.85,
		personnel: 10_000,
		exports: 0,
		tech: 10,
		gdp: 0.03,
		strategy: 20,
		gini: 30.3,
		trade: -12.69,
		debt: 39.74
	},
	MK: {
		spend: 0.28,
		personnel: 8_000,
		exports: 0,
		tech: 10,
		gdp: 0.02,
		strategy: 25,
		gini: 33.5,
		trade: -11.66
	},
	ME: {
		spend: 0.12,
		personnel: 2_000,
		exports: 0,
		tech: 5,
		gdp: 0.01,
		strategy: 20,
		gini: 34.3,
		trade: -26.02
	},
	MT: {
		spend: 0.08,
		personnel: 2_000,
		exports: 0,
		tech: 5,
		gdp: 0.03,
		strategy: 15,
		gini: 31.8,
		trade: 18.84,
		debt: 29.97
	}
};

export interface PowerResult {
	/** 0-100, one decimal, over the pillars that could be scored. */
	score: number;
	pillars: Partial<Record<PowerPillar, number>>;
}

const clamp = (value: number) => (Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0);

/** A square-root scale against an absolute anchor, saturated at 100. */
const root = (value: number, anchor: number) => clamp(100 * Math.sqrt(Math.max(0, value) / anchor));

/** The pillar scores for one country, each clamped to 0-100 against fixed anchors. */
export function pillarScores(figures: PowerFigures): Partial<Record<PowerPillar, number>> {
	const scores: Partial<Record<PowerPillar, number>> = {
		outlays: root(figures.spend, 1000),
		forces: clamp(100 * Math.min(1, figures.personnel / 2_000_000)),
		exports: clamp(100 * (figures.exports / 42)),
		tech: clamp(figures.tech),
		economy: root(figures.gdp, 30),
		strategy: clamp(figures.strategy)
	};
	// Fiscal health: no debt is 100, 100% of GDP is 0; a surplus earns up to 100.
	if (figures.debt != null || figures.trade != null) {
		const parts: number[] = [];
		if (figures.debt != null) parts.push(clamp(100 - figures.debt));
		if (figures.trade != null) parts.push(clamp(50 + figures.trade * 5));
		scores.fiscal = parts.reduce((sum, part) => sum + part, 0) / parts.length;
	}
	// Equality: a Gini of 0 is perfect, 50 and above scores nothing.
	if (figures.gini != null) scores.society = clamp(100 - figures.gini * 2);
	if (figures.press != null) scores.press = clamp(figures.press);
	return scores;
}

/** The 5-95% band of a country's score when every pillar weight is perturbed
 * by up to ±`spread` (seeded, so the same country always gives the same band).
 * It says how much of the ranking rests on the choice of weights. */
export function powerSensitivity(
	region: string,
	rounds = 200,
	spread = 0.25
): { low: number; high: number } | null {
	const result = powerIndex(region);
	if (!result) return null;
	const keys = Object.keys(result.pillars) as PowerPillar[];
	let seed = 20261216;
	// A tiny LCG: deterministic without depending on the host's Math.random.
	const random = () => {
		seed = (seed * 1664525 + 1013904223) % 4294967296;
		return seed / 4294967296;
	};
	const scores: number[] = [];
	for (let round = 0; round < rounds; round++) {
		const factors = new Map(keys.map((key) => [key, 1 - spread + random() * 2 * spread]));
		const weight = keys.reduce((sum, key) => sum + POWER_WEIGHTS[key] * factors.get(key)!, 0);
		const total = keys.reduce(
			(sum, key) => sum + result.pillars[key]! * POWER_WEIGHTS[key] * factors.get(key)!,
			0
		);
		scores.push(total / weight);
	}
	scores.sort((a, b) => a - b);
	const at = (q: number) => Math.round(scores[Math.floor(q * rounds)] * 10) / 10;
	return { low: at(0.05), high: at(0.95) };
}

/** The weighted MNPX for a country, or null when no figures are recorded for it. */
export function powerIndex(region: string): PowerResult | null {
	const figures = POWER_DATA[region.toUpperCase()];
	if (!figures) return null;
	const pillars = pillarScores(figures);
	const keys = Object.keys(pillars) as PowerPillar[];
	// Missing pillars simply redistribute their weight.
	const weight = keys.reduce((sum, key) => sum + POWER_WEIGHTS[key], 0);
	const total = keys.reduce((sum, key) => sum + pillars[key]! * POWER_WEIGHTS[key], 0);
	return { score: weight > 0 ? Math.round((total / weight) * 10) / 10 : 0, pillars };
}
