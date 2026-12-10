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
}

export type PowerPillar = 'outlays' | 'forces' | 'exports' | 'tech' | 'economy' | 'strategy';

export const POWER_WEIGHTS: Record<PowerPillar, number> = {
	outlays: 0.25,
	forces: 0.1,
	exports: 0.15,
	tech: 0.15,
	economy: 0.2,
	strategy: 0.15
};

/**
 * The figures behind MNPX, by ISO country code, as recorded in POWER_INDEX.md.
 * Spending and export shares come from SIPRI, European personnel from the IISS
 * Military Balance; personnel elsewhere, GDP and the rubrics are estimates.
 * Update them by hand when the yearly sources come out.
 */
export const POWER_DATA: Record<string, PowerFigures> = {
	// The worked example of POWER_INDEX.md.
	DE: { spend: 114, personnel: 181_000, exports: 5.7, tech: 65, gdp: 4.7, strategy: 60 },
	US: { spend: 954, personnel: 1_320_000, exports: 42, tech: 100, gdp: 29, strategy: 100 },
	CN: { spend: 336, personnel: 2_000_000, exports: 5.6, tech: 85, gdp: 19, strategy: 85 },
	RU: { spend: 190, personnel: 1_100_000, exports: 6.8, tech: 65, gdp: 2.2, strategy: 90 },
	FR: { spend: 68, personnel: 203_850, exports: 9.8, tech: 72, gdp: 3.2, strategy: 78 },
	GB: { spend: 89, personnel: 144_400, exports: 3.4, tech: 70, gdp: 3.8, strategy: 75 },
	IT: { spend: 48.1, personnel: 160_900, exports: 5.1, tech: 55, gdp: 2.4, strategy: 55 },
	PL: { spend: 46.8, personnel: 100_450, exports: 3, tech: 35, gdp: 0.9, strategy: 45 },
	// Wartime figures are rough: spending is SIPRI's bracketed value, the rest estimates.
	UA: { spend: 84.1, personnel: 700_000, exports: 0.5, tech: 45, gdp: 0.18, strategy: 40 },
	// Further SIPRI spenders and suppliers, with the IISS European personnel counts.
	IN: { spend: 92.1, personnel: 1_450_000, exports: 0.3, tech: 55, gdp: 3.9, strategy: 65 },
	JP: { spend: 62.2, personnel: 247_000, exports: 0.5, tech: 80, gdp: 4.2, strategy: 65 },
	KR: { spend: 47.8, personnel: 500_000, exports: 3, tech: 75, gdp: 1.8, strategy: 55 },
	IL: { spend: 48.3, personnel: 170_000, exports: 4.4, tech: 85, gdp: 0.55, strategy: 70 },
	SA: { spend: 83.2, personnel: 257_000, exports: 0.1, tech: 25, gdp: 1.1, strategy: 50 },
	ES: { spend: 40.2, personnel: 124_150, exports: 2.3, tech: 45, gdp: 1.7, strategy: 50 },
	TR: { spend: 25, personnel: 355_200, exports: 1.1, tech: 55, gdp: 1.3, strategy: 60 },
	GR: { spend: 7.35, personnel: 132_200, exports: 0.2, tech: 35, gdp: 0.25, strategy: 45 },
	RO: { spend: 8.55, personnel: 69_900, exports: 0.1, tech: 25, gdp: 0.35, strategy: 40 },
	BG: { spend: 1.66, personnel: 36_950, exports: 0.1, tech: 20, gdp: 0.1, strategy: 30 },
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
	/** 0-100, one decimal. */
	score: number;
	pillars: Record<PowerPillar, number>;
}

/** The pillar scores for one country, each 0-100 against fixed anchors. */
export function pillarScores(figures: PowerFigures): Record<PowerPillar, number> {
	return {
		outlays: 100 * Math.sqrt(figures.spend / 1000),
		forces: 100 * Math.min(1, figures.personnel / 2_000_000),
		exports: 100 * (figures.exports / 42),
		tech: figures.tech,
		economy: 100 * Math.sqrt(figures.gdp / 30),
		strategy: figures.strategy
	};
}

/** The weighted MNPX for a country, or null when no figures are recorded for it. */
export function powerIndex(region: string): PowerResult | null {
	const figures = POWER_DATA[region.toUpperCase()];
	if (!figures) return null;
	const pillars = pillarScores(figures);
	const total = (Object.keys(pillars) as PowerPillar[]).reduce(
		(sum, key) => sum + pillars[key] * POWER_WEIGHTS[key],
		0
	);
	return { score: Math.round(total * 10) / 10, pillars };
}
