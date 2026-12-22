/** The adverts, placements and figures of one account, and everything the manager changes. */
import { m } from '#lib/paraglide/messages.js';
import { toasts } from '#lib/toast.svelte.js';
import { fromAd, readableColours } from './adForm.js';
import { switching, type AdState, type SortBy } from './adList.js';
import { call, problem, saveAd } from './api.js';
import { t } from './i18n.js';
import type { ManagedAd, Me, Publisher, Stats } from './types.js';

/** Something the manager asks the server for. Every part loads on its own, so one that fails
 *  leaves the others alone, and the last answer stays until the next one is there. */
export class Part<T> {
	value = $state.raw<T>();
	failure = $state.raw<unknown>();
	busy = $state(false);
	readonly #ask: () => Promise<T>;
	#turn = 0;

	constructor(ask: () => Promise<T>) {
		this.#ask = ask;
	}

	load = async () => {
		const turn = ++this.#turn;
		this.busy = true;
		try {
			const value = await this.#ask();
			if (turn !== this.#turn) return;
			this.value = value;
			this.failure = undefined;
		} catch (cause) {
			if (turn === this.#turn) this.failure = cause;
		} finally {
			if (turn === this.#turn) this.busy = false;
		}
	};
}

export const PERIODS = [7, 30, 90] as const;
export type Period = (typeof PERIODS)[number];

const failed = (cause: unknown) => toasts.show(problem(cause, t), { tone: 'error' });

export class Manager {
	readonly me = new Part(() => call<Me>('me'));
	readonly ads = new Part(async () => (await call<{ ads: ManagedAd[] }>('list_ads')).ads);
	readonly places = new Part(
		async () => (await call<{ publishers: Publisher[] }>('publishers')).publishers
	);
	readonly stats = new Part(
		async () => (await call<{ stats: Stats }>('stats', { days: this.days })).stats
	);

	/** What is on show; it stays when somebody looks at another view in between. */
	days = $state<Period>(30);
	query = $state('');
	only = $state<AdState | 'all'>('all');
	sort = $state<SortBy>('views');

	#loadedAt = 0;
	load = () => {
		this.#loadedAt = Date.now();
		for (const part of [this.me, this.ads, this.places, this.stats]) void part.load();
	};

	/** Adverts and Stars also change in the bot, so coming back to the page looks again. */
	refresh = () => {
		if (Date.now() - this.#loadedAt > 60_000) this.load();
	};

	setDays(days: Period) {
		this.days = days;
		void this.stats.load();
	}

	#put(id: string, fields: Partial<ManagedAd>) {
		this.ads.value = this.ads.value?.map((ad) => (ad.id === id ? { ...ad, ...fields } : ad));
	}

	/** Shows a change at once and takes it back when the server refuses it. */
	async #change(ad: ManagedAd, fields: Partial<ManagedAd>, done: string, undo?: () => void) {
		this.#put(ad.id, fields);
		try {
			await call('update_ad', { id: ad.id, ...fields });
			toasts.show(done, undo && { action: { label: m.toastUndo(), run: undo } });
		} catch (cause) {
			this.#put(ad.id, ad);
			failed(cause);
		}
	}

	show(ad: ManagedAd, on: boolean, again = false): Promise<void> {
		const fields = switching(ad, on);
		return this.#change(
			ad,
			fields,
			on ? m.litfassSwitchedOn() : m.litfassSwitchedOff(),
			again ? undefined : () => void this.show({ ...ad, ...fields }, !on, true)
		);
	}

	/** Gives an advert the nearest colours that can be read. */
	recolour(ad: ManagedAd): Promise<void> {
		const { background, color, accent } = fromAd(ad);
		const nearest = readableColours({ background, color, accent });
		const style = { color: nearest.color ?? color, accent: nearest.accent ?? accent };
		const next = { ...ad, style: { ...ad.style, ...style } };
		return this.#change(ad, { style: next.style }, m.litfassRecoloured(), () => {
			const before = { ...next.style, color, accent };
			void this.#change(next, { style: before }, m.litfassRecolourUndone());
		});
	}

	async boost(ad: ManagedAd) {
		try {
			const { stars } = await call<{ stars: number }>('boost_ad', { id: ad.id });
			if (this.me.value) this.me.value = { ...this.me.value, stars };
			this.#put(ad.id, { boosted_until: Math.floor(Date.now() / 1000) + 7 * 86_400 });
			toasts.show(m.litfassBoosted());
		} catch (cause) {
			failed(cause);
		}
	}

	/** The copy starts switched off and unpaid: a paid one would cost the activation again.
	 *  Resolves to its id. */
	async copy(ad: ManagedAd): Promise<string | undefined> {
		try {
			return (await saveAd({ ...fromAd(ad), paused: true, paid: false })).id;
		} catch (cause) {
			failed(cause);
		}
	}

	/** Resolves to whether it is gone. */
	async remove(ad: ManagedAd): Promise<boolean> {
		try {
			await call('delete_ad', { id: ad.id });
			this.ads.value = this.ads.value?.filter(({ id }) => id !== ad.id);
			toasts.show(m.litfassDeleted());
			return true;
		} catch (cause) {
			failed(cause);
			return false;
		}
	}

	/** Changes a rule of a placement. Resolves to whether the server took it. */
	async setPlace(place: Publisher, fields: Partial<Publisher>): Promise<boolean> {
		const put = (values: Partial<Publisher>) =>
			(this.places.value = this.places.value?.map((one) =>
				one.id === place.id ? { ...one, ...values } : one
			));
		put(fields);
		try {
			await call('set_publisher', { id: place.id, ...fields });
			return true;
		} catch (cause) {
			put(place);
			failed(cause);
			return false;
		}
	}
}
