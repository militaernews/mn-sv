/** The signed-in viewer as the browser knows it, loaded from `/api/me`.
 *
 * One shared store for the header and everything else that shows sign-in or
 * rights-dependent UI. It is a hint for the UI only: the server checks every
 * right again. */
import type { Right, Role } from './rights.js';

export interface ViewerUser {
	sub: string;
	name: string;
	provider: 'google' | 'telegram';
}

interface MeResponse {
	user: ViewerUser | null;
	role?: Role;
	rights?: Right[];
	expires?: number | null;
}

// The last answer of this tab, so a reload or client navigation shows the
// right button at once instead of flashing the signed-out one. Reconciled by
// the next /api/me request.
const STORED_KEY = 'mn-sv:viewer';

function readStored(): MeResponse | null {
	try {
		const raw = sessionStorage.getItem(STORED_KEY);
		return raw ? (JSON.parse(raw) as MeResponse) : null;
	} catch {
		return null;
	}
}

function store(data: MeResponse | null) {
	try {
		sessionStorage.setItem(STORED_KEY, JSON.stringify(data));
	} catch {
		// Storage blocked: the store just starts empty.
	}
}

class ViewerStore {
	user = $state<ViewerUser | null>(null);
	role = $state<Role>('free');
	rights = $state<Right[]>([]);
	expires = $state<number | null>(null);
	/** True once the first answer arrived (or failed). */
	loaded = $state(false);
	/** Something to show: a stored answer from this tab, or a fresh one. */
	known = $state(false);

	signedIn = $derived(this.user !== null);
	isAdmin = $derived(this.rights.includes('admin'));

	#pending: Promise<void> | null = null;

	constructor() {
		const stored = readStored();
		if (!stored) return;
		this.user = stored.user ?? null;
		this.role = stored.role ?? 'free';
		this.rights = stored.rights ?? [];
		this.expires = stored.expires ?? null;
		this.known = true;
	}

	can(right: Right): boolean {
		return this.rights.includes(right);
	}

	/** Fetch `/api/me` again; concurrent calls share one request. A failed request
	 * keeps the last known state instead of signing the viewer out. */
	refresh(): Promise<void> {
		this.#pending ??= fetch('/api/me', { credentials: 'same-origin' })
			.then((response) => (response.ok ? (response.json() as Promise<MeResponse>) : null))
			.then((data) => {
				if (!data) return;
				this.user = data.user ?? null;
				this.role = data.role ?? 'free';
				this.rights = data.rights ?? [];
				this.expires = data.expires ?? null;
				store({
					user: this.user,
					role: this.role,
					rights: this.rights,
					expires: this.expires
				});
			})
			.catch(() => {})
			.finally(() => {
				this.loaded = true;
				this.known = true;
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
