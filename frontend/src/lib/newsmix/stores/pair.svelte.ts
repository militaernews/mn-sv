/** Two channels picked from the lists to be put side by side.
 *
 * While `on`, the rows of every Newsmix list are switches instead of links. Nothing is stored:
 * the pick ends with the visit, and the comparison itself lives in its address. */
import type { ChannelSummary } from '../types.js';

type Picked = Pick<ChannelSummary, 'channelId' | 'name' | 'username' | 'language' | 'avatar'>;

class PairStore {
	on = $state(false);
	picked = $state.raw<Picked[]>([]);

	get full(): boolean {
		return this.picked.length === 2;
	}

	/** The comparison of what is picked. */
	get href(): string {
		const [a, b] = this.picked;
		const params = new URLSearchParams();
		if (a) params.set('a', String(a.channelId));
		if (b) params.set('b', String(b.channelId));
		return `/newsmix/compare?${params}`;
	}

	has(channelId: number): boolean {
		return this.picked.some((channel) => channel.channelId === channelId);
	}

	/** Takes a channel in or out. With both sides set, a third one replaces the second. */
	toggle(channel: Picked): void {
		if (this.has(channel.channelId)) this.drop(channel.channelId);
		else this.picked = [...this.picked.slice(0, 1), channel];
	}

	drop(channelId: number): void {
		this.picked = this.picked.filter((channel) => channel.channelId !== channelId);
	}

	start(): void {
		this.on = true;
	}

	stop(): void {
		this.on = false;
		this.picked = [];
	}
}

export const pair = new PairStore();
