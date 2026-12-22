/** The areas of the changelog: what they are called, their picture and the page they are about. */
import type { ChangeScope } from './changelog.js';
import { m } from './paraglide/messages.js';

export interface ChangeArea {
	label: () => string;
	image: string;
	href?: string;
}

export const CHANGE_AREAS: Record<ChangeScope, ChangeArea> = {
	general: { label: m.changelogScopeGeneral, image: '/img/mn.svg' },
	newsmix: { label: () => 'Newsmix', image: '/img/newsmix.svg', href: '/newsmix' },
	viz: { label: () => 'Viz', image: '/img/viz.svg', href: '/viz' },
	chart: { label: () => 'Chart', image: '/img/chart.svg', href: '/chart' },
	geo: { label: () => 'Geo', image: '/img/geo.svg', href: '/geo' },
	fwd: { label: () => 'Fwd', image: '/img/fwd.svg' },
	litfass: { label: () => 'Litfass', image: '/img/litfass.svg', href: '/litfass' },
	bots: { label: m.changelogScopeBots, image: '/img/ptb-kit.svg', href: '/tools?group=bots' }
};
