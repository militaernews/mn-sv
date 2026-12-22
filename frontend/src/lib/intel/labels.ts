/** What the figures are called and where they come from, in the reader's language. */
import { m } from '../paraglide/messages.js';
import { QUIET, type MeasureId } from './measures.js';
import type { FigureId } from './figures.js';
import type { ViewId } from './lands.js';
import type { PowerPillar } from './power.js';

export const MEASURE_NAME: Record<MeasureId, () => string> = {
	sources: m.intelSources,
	posts: m.nmPosts,
	change: m.intelChange,
	power: m.intelPowerTitle,
	spend: m.intelSpend,
	burden: m.intelBurden,
	forces: m.intelForces,
	exports: m.intelPowerExports,
	wealth: m.intelFactGdpPerCapita
};

export const MEASURE_NOTE: Record<MeasureId, () => string> = {
	sources: m.intelNoteSources,
	posts: m.intelNotePosts,
	change: () => m.intelNoteChange({ count: QUIET }),
	power: m.intelPowerHint,
	spend: m.intelNoteSpend,
	burden: m.intelNoteBurden,
	forces: m.intelNoteForces,
	exports: m.intelNoteExports,
	wealth: m.intelFactsSource
};

export const VIEW_NAME: Record<ViewId, () => string> = {
	world: m.intelViewWorld,
	europe: m.intelViewEurope,
	mideast: m.intelViewMideast,
	asia: m.intelViewAsia,
	africa: m.intelViewAfrica,
	americas: m.intelViewAmericas
};

export const PILLAR_NAME: Record<PowerPillar, () => string> = {
	outlays: m.intelPowerOutlays,
	forces: m.intelPowerForces,
	exports: m.intelPowerExports,
	tech: m.intelPowerTech,
	economy: m.intelPowerEconomy,
	fiscal: m.intelPowerFiscal,
	society: m.intelPowerSociety,
	press: m.intelPowerPress,
	strategy: m.intelPowerStrategy
};

export const FIGURE_NAME: Record<FigureId, () => string> = {
	spend: m.intelSpend,
	burden: m.intelBurden,
	forces: m.intelForces,
	exports: m.intelPowerExports,
	population: m.intelFactPopulation,
	gdpPerCapita: m.intelFactGdpPerCapita,
	militaryBurden: m.intelFactMilitaryBurden,
	armedForces: m.intelFactArmedForces,
	inflation: m.intelFactInflation,
	unemployment: m.intelFactUnemployment,
	debt: m.intelFactDebt,
	trade: m.intelFactTrade,
	gini: m.intelFactGini,
	urban: m.intelFactUrban,
	lifeExpectancy: m.intelFactLifeExpectancy
};
