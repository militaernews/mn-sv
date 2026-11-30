// src/lib/stores/favorites.svelte.ts
const FAVORITES_KEY = 'telegram_channel_favorites';

function createFavoritesStore() {
	let favorites = $state<Set<number>>(new Set());
	let initialized = false;
	let currentUser: string | null = null;

	function loadFromLocalStorage() {
		if (typeof window === 'undefined') return;
		try {
			const stored = localStorage.getItem(FAVORITES_KEY);
			if (stored) favorites = new Set(JSON.parse(stored) as number[]);
		} catch (error) {
			console.error('Failed to load favorites from localStorage:', error);
		}
	}

	function saveToLocalStorage() {
		if (typeof window === 'undefined') return;
		try {
			localStorage.setItem(FAVORITES_KEY, JSON.stringify(Array.from(favorites)));
		} catch (error) {
			console.error('Failed to save favorites to localStorage:', error);
		}
	}

	function initialize() {
		if (!initialized && typeof window !== 'undefined') {
			loadFromLocalStorage();
			initialized = true;
		}
	}

	/** Signed-in users keep favorites on their account; guests keep them locally. */
	async function hydrate(user: string | null) {
		currentUser = user;
		initialized = true;
		if (user) {
			try {
				const response = await fetch('/newsmix/api/favorites');
				if (response.ok) {
					const data = (await response.json()) as { ids: number[] };
					favorites = new Set(data.ids ?? []);
					saveToLocalStorage();
					return;
				}
			} catch (error) {
				console.error('Failed to load account favorites:', error);
			}
		}
		loadFromLocalStorage();
	}

	function toggle(channelId: number) {
		initialize();
		const add = !favorites.has(channelId);
		if (add) favorites.add(channelId);
		else favorites.delete(channelId);
		saveToLocalStorage();
		if (currentUser) {
			void fetch('/newsmix/api/favorites', {
				method: add ? 'POST' : 'DELETE',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ channelId })
			}).catch((error) => console.error('Failed to save favorite:', error));
		}
	}

	function isFavorite(channelId: number): boolean {
		initialize();
		return favorites.has(channelId);
	}

	function getCount(): number {
		initialize();
		return favorites.size;
	}

	function getIds(): number[] {
		initialize();
		return Array.from(favorites);
	}

	return {
		get count() {
			return getCount();
		},
		get ids() {
			return getIds();
		},
		toggle,
		isFavorite,
		initialize,
		hydrate
	};
}

export const favoritesStore = createFavoritesStore();
