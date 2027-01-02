/** The signed-in viewer as the browser knows it, loaded from `/api/me`.
 *
 * One shared store for the header and everything else that shows sign-in or
 * rights-dependent UI. It is a hint for the UI only: the server checks every
 * right again. Pages rendered on demand get the viewer with their data and do
 * not need this store; prerendered pages are shared by everyone, so there the
 * browser asks once after load.
 */
import type { Right, Role } from './rights.js';

export interface ViewerUser {
	sub: string;
	name: string;
	provider: 'google' | 'telegram';
	picture?: string | null;
}

/** What `/api/me` and the root layout data carry. */
export interface ViewerPayload {
	user: ViewerUser | null;
	role: Role;
	rights: Right[];
	expires: number | null;
}

class ViewerStore {
	user = $state<ViewerUser | null>(null);
	role = $state<Role>('free');
	rights = $state<Right[]>([]);
	expires = $state<number | null>(null);
	/** True once the first answer arrived (or failed). */
	loaded = $state(false);

	signedIn = $derived(this.user !== null);
	isAdmin = $derived(this.rights.includes('admin'));

	#pending: Promise<void> | null = null;

	can(right: Right): boolean {
		return this.rights.includes(right);
	}

	/** Fetch `/api/me` again; concurrent calls share one request. A failed request
	 * keeps the last known state instead of signing the viewer out. */
	refresh(): Promise<void> {
		this.#pending ??= fetch('/api/me', { credentials: 'same-origin' })
			.then((response) => (response.ok ? (response.json() as Promise<ViewerPayload>) : null))
			.then((data) => {
				if (!data) return;
				this.user = data.user ?? null;
				this.role = data.role ?? 'free';
				this.rights = data.rights ?? [];
				this.expires = data.expires ?? null;
			})
			.catch(() => {})
			.finally(() => {
				this.loaded = true;
				this.#pending = null;
			});
		return this.#pending;
	}

	/** Load once; later calls reuse the loaded state. */
	ensure(): Promise<void> {
		return this.loaded ? Promise.resolve() : this.refresh();
	}
}

export const viewer = new ViewerStore();

/** Paths whose visit can change the session cookie. */
export const AUTH_FLOW = /^\/(login|logout|auth|account|invite|stars)(\/|$)/;
