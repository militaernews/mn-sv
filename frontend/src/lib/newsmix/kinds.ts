/** An icon for each kind of channel, so a list can be scanned by shape. */
import IconAnalysis from '~icons/lucide/chart-spline';
import IconAggregator from '~icons/lucide/layers';
import IconFigure from '~icons/lucide/circle-user-round';
import IconGovernment from '~icons/lucide/landmark';
import IconMedia from '~icons/lucide/tv';
import IconMemes from '~icons/lucide/smile';
import IconMilblog from '~icons/lucide/crosshair';
import IconNews from '~icons/lucide/newspaper';
import IconOsint from '~icons/lucide/scan-search';
import IconOther from '~icons/lucide/shapes';
import type { NavIcon } from '#lib/sitePages.js';
import type { Category } from './analysis.js';

export const KIND_ICONS: Record<Category, NavIcon> = {
	news: IconNews,
	media: IconMedia,
	milblog: IconMilblog,
	osint: IconOsint,
	analysis: IconAnalysis,
	aggregator: IconAggregator,
	government: IconGovernment,
	public_figure: IconFigure,
	memes: IconMemes,
	other: IconOther
};
