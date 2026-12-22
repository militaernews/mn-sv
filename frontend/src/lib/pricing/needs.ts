/** The words and pictures for the wishes in `planFit.ts`, in the order the page lists them. */
import IconBot from '~icons/lucide/bot';
import IconRoute from '~icons/lucide/route';
import IconSpline from '~icons/lucide/spline';
import IconStamp from '~icons/lucide/stamp';
import { m } from '../paraglide/messages.js';
import { PROJECTS, type Project } from '../projects.js';
import type { NavIcon } from '../sitePages.js';
import type { NeedId } from './planFit.js';

export interface Need {
	id: NeedId;
	label: () => string;
	/** The tool it happens in; its name stands below the wish. */
	tool?: Project;
	/** Where it works, when that is not a single tool. */
	where?: string;
	icon?: NavIcon;
	/** A few words for "not in Pro: …". */
	short?: () => string;
	/** The page to open, for what works without a pass. */
	href?: string;
}

const tool = (id: string) => PROJECTS.find((project) => project.id === id);

export const TOOL_NEEDS: readonly Need[] = [
	{ id: 'newsmix', label: m.taskFollow, tool: tool('newsmix') },
	{ id: 'viz', label: m.taskSource, tool: tool('viz') },
	{ id: 'geo', label: m.taskMap, tool: tool('geo') },
	{ id: 'chart', label: m.taskChart, tool: tool('chart') },
	{ id: 'socmed', label: m.taskAccounts, tool: tool('socmed') },
	{ id: 'links', label: m.pricingNeedLinks, tool: tool('litfass') }
];

export const EXTRA_NEEDS: readonly Need[] = [
	{
		id: 'watermark',
		label: m.pricingNeedWatermark,
		short: m.pricingShortWatermark,
		where: 'Geo, Chart',
		icon: IconStamp
	},
	{
		id: 'history',
		label: m.pricingNeedHistory,
		short: m.pricingShortHistory,
		where: 'Viz',
		icon: IconRoute
	},
	{
		id: 'vector',
		label: m.pricingNeedVector,
		short: m.pricingShortVector,
		where: 'Chart',
		icon: IconSpline
	},
	{
		id: 'assistant',
		label: m.pricingNeedAssistant,
		short: m.pricingShortAssistant,
		where: 'MCP',
		icon: IconBot
	}
];

export const OPEN_NEEDS: readonly Need[] = [
	{ id: 'compare', label: m.taskCompare, tool: tool('newsmix'), href: '/newsmix/compare' },
	{ id: 'convert', label: m.taskConvert, tool: tool('socmed'), href: '/socmed/converters' },
	{ id: 'regions', label: m.taskRegion, tool: tool('intel'), href: '/intel' }
];

/** The wish that stands for a tool, for somebody who comes from its door. */
export function needOfTool(id: string | undefined): NeedId[] {
	return TOOL_NEEDS.filter((need) => need.tool?.id === id).map((need) => need.id);
}

/** Short names of extras, for a sentence. */
export function shortNames(ids: readonly NeedId[]): string[] {
	return EXTRA_NEEDS.filter((need) => ids.includes(need.id)).map((need) => need.short!());
}
