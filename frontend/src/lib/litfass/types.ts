/** Types shared with the litfass package (`litfass/src`), the single source of the feed format. */
export type { Ad, AdStyle, AdText, Placement } from '../../../../litfass/src/index.js';
import type { AdStyle, AdText, Placement } from '../../../../litfass/src/index.js';

/** An advert as the manager answers it: the stored entry, which differs from the one in a feed. */
export interface ManagedAd {
	id: string;
	url: string;
	/** Texts per language; empty until the first one is written. */
	text: Record<string, AdText>;
	emoji?: string | null;
	video?: string | null;
	/** Set once a picture was sent to the bot; `image_rev` counts its replacements. */
	image_file_id?: string | null;
	image_rev?: number;
	/** The channel people have to join, as `@name` or a chat id. */
	task_chat?: string | null;
	/** The second text; `{}` when there is none. */
	ab?: Partial<AdText>;
	/** Unix seconds; 0 when it was never boosted. */
	boosted_until?: number;
	weight?: number;
	/** ISO dates: the first day and the first day without the advert. */
	start?: string | null;
	end?: string | null;
	paused?: boolean | number;
	paid?: boolean | number;
	placements?: Placement[];
	categories?: string[];
	style?: AdStyle;
	created_by?: number | null;
	created_at?: number;
}

export interface Events {
	view: number;
	click: number;
	reward: number;
}

/** What one advert or one placement brought in. */
export interface Result {
	views: number;
	clicks: number;
	rewards: number;
	ctr: number;
}

export interface Stats {
	days: number;
	totals: Events;
	previous: Events;
	ctr: number;
	previousCtr: number;
	series: Array<{ day: string } & Events>;
	ads: Array<{ id: string; title: string; variants?: Record<'a' | 'b', Result> } & Result>;
	placements: Array<{ id: number; name: string } & Result>;
}

export interface Publisher {
	id: number;
	name: string;
	key: string;
	/** `web`, `bot` or `channel`. */
	kind: string;
	categories?: string[];
	blocked: boolean | number;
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
