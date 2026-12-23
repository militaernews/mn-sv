/** Sends the forms of the console: asks first where something cannot be taken back, keeps the
 *  page when no answer comes, and sends the opposite action for "Undo". */
import { applyAction, deserialize, type SubmitFunction } from '$app/forms';
import { refreshAll } from '$app/navigation';
import { m } from '#lib/paraglide/messages.js';
import { toasts } from '#lib/toast.svelte.js';
import { t } from './i18n.js';
import type { AdminActionResult } from './section.js';

export interface Steps {
	/** Asks before anything is sent; false leaves everything as it is. */
	ask?: (sent: FormData) => boolean | Promise<boolean>;
	/** Runs once it has worked and the page shows the new state. */
	done?: (result: AdminActionResult, sent: FormData) => void;
	/** Leave the fields as they are after a success. */
	keep?: boolean;
	/** Say a failure in a toast too: for long forms, where the notice at the end is out of sight. */
	aloud?: boolean;
}

export class Sender {
	/** Name of the action that is on its way. */
	busy = $state<string | null>(null);
	/** Something was sent from this page, so a toast has told about it. */
	sent = $state(false);

	/** For `use:enhance`. Without scripts the form is sent the plain way. */
	form(name: string, { ask, done, keep = false, aloud = false }: Steps = {}): SubmitFunction {
		return async ({ formData, cancel }) => {
			if (this.busy || (ask && !(await ask(formData)))) return cancel();
			this.busy = name;
			this.sent = true;
			return async ({ result, update }) => {
				try {
					// The usual answer to a lost connection is an error page; what was typed would be gone.
					if (result.type === 'error') return this.#silent();
					// Stay on this page: a plain form would land on it without the search in its address.
					await update({ reset: !keep, navigate: false });
					const answer = 'data' in result ? (result.data as unknown as AdminActionResult) : null;
					if (result.type === 'success') done?.(answer!, formData);
					else if (aloud) this.#failed(answer);
				} finally {
					this.busy = null;
				}
			};
		};
	}

	/** Sends an action of this page without a form. Resolves to whether it worked. */
	async post(name: string, fields: Record<string, string | string[]>): Promise<boolean> {
		if (this.busy) return false;
		this.busy = name;
		this.sent = true;
		try {
			const body = new URLSearchParams();
			for (const [key, value] of Object.entries(fields))
				for (const one of [value].flat()) body.append(key, one);
			const response = await fetch(`?/${name}`, {
				method: 'POST',
				headers: { accept: 'application/json', 'x-sveltekit-action': 'true' },
				cache: 'no-store',
				body
			});
			const result = deserialize<AdminActionResult & Record<string, unknown>, never>(
				await response.text()
			);
			if (result.type !== 'success' && result.type !== 'failure') {
				this.#silent();
				return false;
			}
			await refreshAll();
			await applyAction(result);
			if (result.type === 'failure') this.#failed(result.data as AdminActionResult | undefined);
			return result.type === 'success';
		} catch {
			this.#silent();
			return false;
		} finally {
			this.busy = null;
		}
	}

	/** The outcome to show beside the form: failures, and successes no toast has told about. */
	outcome(result: AdminActionResult | null): AdminActionResult | null {
		return result?.ok && this.sent ? null : result;
	}

	#failed(answer?: AdminActionResult | null) {
		if (answer) toasts.show(t(answer.message), { tone: 'error' });
	}
	#silent() {
		toasts.show(m.adminSendFailed(), { tone: 'error' });
	}
}
