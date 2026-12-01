/** Favourite channels of the signed-in viewer.
 *
 * Newsmix is only reachable when signed in, so favourites live on the account.
 * The layout hands over the saved ids; toggles update the UI at once and roll
 * back if the server refuses. */
import { SvelteSet } from 'svelte/reactivity';

class FavoritesStore {
	#ids = new SvelteSet<number>();
	/** True once the account's ids arrived. */
	ready = $state(false);
	/** Set when the last toggle could not be saved. */
	failed = $state(false);

	get count(): number {
		return this.#ids.size;
	}

	get ids(): number[] {
		return [...this.#ids];
	}

	has(channelId: number): boolean {
		return this.#ids.has(channelId);
	}

	hydrate(ids: readonly number[]): void {
		this.#ids.clear();
		for (const id of ids) this.#ids.add(Number(id));
		this.ready = true;
	}

	async toggle(channelId: number): Promise<boolean> {
		const add = !this.#ids.has(channelId);
		if (add) this.#ids.add(channelId);
		else this.#ids.delete(channelId);
		this.failed = false;
		try {
			const response = await fetch('/newsmix/api/favorites', {
				method: add ? 'POST' : 'DELETE',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ channelId })
			});
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
		} catch {
			if (add) this.#ids.delete(channelId);
			else this.#ids.add(channelId);
			this.failed = true;
		}
		return this.#ids.has(channelId);
	}
}

export const favorites = new FavoritesStore();
