/** Types shared with the litfass package (`litfass/src`), the single source of the feed format. */
export type { Ad, AdStyle, AdText, Placement } from '../../../../litfass/src/index.js';
import type { Ad } from '../../../../litfass/src/index.js';

/** An advert as the manager sees it: the feed fields plus its management state. */
export interface ManagedAd extends Ad {
	paused?: boolean;
	paid?: boolean;
	created_by?: number;
	trackId?: string;
	boosted?: boolean;
	ab?: { title: string; body: string; cta: string };
}

export interface Events {
	view: number;
	click: number;
	reward: number;
}

export interface Stats {
	days: number;
	totals: Events;
	previous: Events;
	ctr: number;
	previousCtr: number;
	series: Array<{ day: string } & Events>;
	ads: Array<{
		id: string;
		title: string;
		views: number;
		clicks: number;
		rewards: number;
		ctr: number;
	}>;
	placements: Array<{
		id: number;
		name: string;
		views: number;
		clicks: number;
		rewards: number;
		ctr: number;
	}>;
}

export interface Publisher {
	id: number;
	name: string;
	key: string;
	kind: string;
	blocked: boolean;
	allow_free: number | boolean;
	price_per_click?: number;
	audience_size?: number;
	boost_only?: number | boolean;
}

export interface Me {
	user: { id: number; first_name?: string; username?: string | null };
	admin: boolean;
	stars?: number;
	earnings?: number;
}
