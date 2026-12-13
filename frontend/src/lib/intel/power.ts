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
		gdp: 4.7,
		strategy: 60,
		debt: 63,
		trade: 5.5,
		gini: 32,
		press: 82
	},
	US: {
		spend: 954,
		personnel: 1_320_000,
		exports: 42,
		tech: 100,
		gdp: 29,
		strategy: 100,
		debt: 122,
		trade: -3.5,
		gini: 41,
		press: 68
	},
	CN: {
		spend: 336,
		personnel: 2_000_000,
		exports: 5.6,
		tech: 85,
		gdp: 19,
		strategy: 85,
		debt: 85,
		trade: 5,
		gini: 38,
		press: 20
	},
	RU: {
		spend: 190,
		personnel: 1_100_000,
		exports: 6.8,
		tech: 65,
		gdp: 2.2,
		strategy: 90,
		debt: 20,
		trade: 8,
		gini: 36,
		press: 25
	},
	FR: {
		spend: 68,
		personnel: 203_850,
		exports: 9.8,
		tech: 72,
		gdp: 3.2,
		strategy: 78,
		debt: 112,
		trade: -1,
		gini: 32,
		press: 75
	},
	GB: {
		spend: 89,
		personnel: 144_400,
		exports: 3.4,
		tech: 70,
		gdp: 3.8,
		strategy: 75,
		debt: 100,
		trade: -2,
		gini: 33,
		press: 75
	},
	IT: {
		spend: 48.1,
		personnel: 160_900,
		exports: 5.1,
		tech: 55,
		gdp: 2.4,
		strategy: 55,
		debt: 137,
		trade: 1,
		gini: 35,
		press: 70
	},
	PL: {
		spend: 46.8,
		personnel: 100_450,
		exports: 3,
		tech: 35,
		gdp: 0.9,
		strategy: 45,
		debt: 50,
		trade: 0,
		gini: 30,
		press: 70
	},
	// Wartime figures are rough: spending is SIPRI's bracketed value, the rest estimates.
	UA: {
		spend: 84.1,
		personnel: 700_000,
		exports: 0.5,
		tech: 45,
		gdp: 0.18,
		strategy: 40,
		debt: 90,
		trade: -5,
		gini: 25,
		press: 55
	},
	// Further SIPRI spenders and suppliers, with the IISS European personnel counts.
	IN: {
		spend: 92.1,
		personnel: 1_450_000,
		exports: 0.3,
		tech: 55,
		gdp: 3.9,
		strategy: 65,
		debt: 82,
		trade: -2,
		gini: 33,
		press: 35
	},
	JP: {
		spend: 62.2,
		personnel: 247_000,
		exports: 0.5,
		tech: 80,
		gdp: 4.2,
		strategy: 65,
		debt: 250,
		trade: 0,
		gini: 33,
		press: 65
	},
	KR: {
		spend: 47.8,
		personnel: 500_000,
		exports: 3,
		tech: 75,
		gdp: 1.8,
		strategy: 55,
		debt: 55,
		trade: 2,
		gini: 32,
		press: 65
	},
	IL: {
		spend: 48.3,
		personnel: 170_000,
		exports: 4.4,
		tech: 85,
		gdp: 0.55,
		strategy: 70,
		debt: 65,
		trade: 3,
		gini: 37,
		press: 45
	},
	SA: {
		spend: 83.2,
		personnel: 257_000,
		exports: 0.1,
		tech: 25,
		gdp: 1.1,
		strategy: 50,
		debt: 30,
		trade: 10,
		gini: 45,
		press: 25
	},
	ES: {
		spend: 40.2,
		personnel: 124_150,
		exports: 2.3,
		tech: 45,
		gdp: 1.7,
		strategy: 50,
		debt: 105,
		trade: 2,
		gini: 34,
		press: 70
	},
	TR: {
		spend: 25,
		personnel: 355_200,
		exports: 1.1,
		tech: 55,
		gdp: 1.3,
		strategy: 60,
		debt: 30,
		trade: -1,
		gini: 44,
		press: 30
	},
	GR: {
		spend: 7.35,
		personnel: 132_200,
		exports: 0.2,
		tech: 35,
		gdp: 0.25,
		strategy: 45
	},
	RO: {
		spend: 8.55,
		personnel: 69_900,
		exports: 0.1,
		tech: 25,
		gdp: 0.35,
		strategy: 40
	},
	BG: {
		spend: 1.66,
		personnel: 36_950,
		exports: 0.1,
		tech: 20,
		gdp: 0.1,
		strategy: 30
	},
	// The rest of the IISS Europe budget table (2023 spending); other fields are estimates.
	AT: { spend: 4.44, personnel: 21_000, exports: 0.1, tech: 30, gdp: 0.52, strategy: 30 },
	BE: { spend: 5.57, personnel: 26_000, exports: 0.2, tech: 30, gdp: 0.65, strategy: 35 },
	HR: { spend: 1.13, personnel: 16_000, exports: 0, tech: 20, gdp: 0.08, strategy: 30 },
	CY: { spend: 0.57, personnel: 12_000, exports: 0, tech: 15, gdp: 0.035, strategy: 25 },
	CZ: { spend: 5.1, personnel: 28_000, exports: 0.3, tech: 35, gdp: 0.35, strategy: 40 },
	DK: { spend: 5.29, personnel: 20_000, exports: 0.1, tech: 40, gdp: 0.42, strategy: 50 },
	EE: { spend: 1.2, personnel: 7_700, exports: 0, tech: 25, gdp: 0.04, strategy: 35 },
	FI: { spend: 6.64, personnel: 24_000, exports: 0.1, tech: 45, gdp: 0.3, strategy: 50 },
	HU: { spend: 4.01, personnel: 41_000, exports: 0, tech: 25, gdp: 0.22, strategy: 35 },
	IE: { spend: 1.28, personnel: 8_000, exports: 0, tech: 20, gdp: 0.56, strategy: 15 },
	LV: { spend: 1.06, personnel: 17_000, exports: 0, tech: 20, gdp: 0.045, strategy: 30 },
	LT: { spend: 2.05, personnel: 23_000, exports: 0, tech: 25, gdp: 0.08, strategy: 35 },
	LU: { spend: 1.19, personnel: 1_000, exports: 0, tech: 10, gdp: 0.09, strategy: 20 },
	NL: { spend: 16.77, personnel: 35_000, exports: 1, tech: 50, gdp: 1.15, strategy: 55 },
	NO: { spend: 7.28, personnel: 26_000, exports: 0.4, tech: 45, gdp: 0.5, strategy: 55 },
	PT: { spend: 2.81, personnel: 27_000, exports: 0.2, tech: 30, gdp: 0.29, strategy: 35 },
	RS: { spend: 1.49, personnel: 28_000, exports: 0.1, tech: 25, gdp: 0.08, strategy: 30 },
	SK: { spend: 2.67, personnel: 19_000, exports: 0, tech: 25, gdp: 0.14, strategy: 30 },
	SI: { spend: 1.02, personnel: 7_000, exports: 0, tech: 20, gdp: 0.07, strategy: 30 },
	SE: { spend: 9.22, personnel: 24_000, exports: 0.5, tech: 55, gdp: 0.6, strategy: 55 },
	CH: { spend: 5.95, personnel: 21_000, exports: 0.2, tech: 45, gdp: 0.9, strategy: 30 },
	AL: { spend: 0.4, personnel: 6_600, exports: 0, tech: 15, gdp: 0.02, strategy: 25 },
	BA: { spend: 0.85, personnel: 10_000, exports: 0, tech: 10, gdp: 0.03, strategy: 20 },
	MK: { spend: 0.28, personnel: 8_000, exports: 0, tech: 10, gdp: 0.015, strategy: 25 },
	ME: { spend: 0.12, personnel: 2_000, exports: 0, tech: 5, gdp: 0.008, strategy: 20 },
	MT: { spend: 0.08, personnel: 2_000, exports: 0, tech: 5, gdp: 0.02, strategy: 15 }
};

export interface PowerResult {
	/** 0-100, one decimal, over the pillars that could be scored. */
	score: number;
	pillars: Partial<Record<PowerPillar, number>>;
}

const clamp = (value: number) => Math.min(100, Math.max(0, value));

/** The pillar scores for one country, each 0-100 against fixed anchors. */
export function pillarScores(figures: PowerFigures): Partial<Record<PowerPillar, number>> {
	const scores: Partial<Record<PowerPillar, number>> = {
		outlays: 100 * Math.sqrt(figures.spend / 1000),
		forces: 100 * Math.min(1, figures.personnel / 2_000_000),
		exports: 100 * (figures.exports / 42),
		tech: figures.tech,
		economy: 100 * Math.sqrt(figures.gdp / 30),
		strategy: figures.strategy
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
