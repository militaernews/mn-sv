/** Short notices at the bottom of the screen ("Link copied"), shown by Toaster.svelte.
 *
 * Only for the result of something the visitor just did. The page itself must show the
 * same fact, because a notice disappears. */

export type ToastTone = 'ok' | 'info' | 'error';

export interface ToastAction {
	label: string;
	run: () => void;
}

export interface Toast {
	id: number;
	message: string;
	tone: ToastTone;
	action?: ToastAction;
	/** Milliseconds until it closes itself. */
	duration: number;
}

export interface ToastOptions {
	tone?: ToastTone;
	action?: ToastAction;
	duration?: number;
}

const MAX = 3;

class ToastStore {
	items = $state<Toast[]>([]);
	#next = 1;

	show(message: string, { tone = 'ok', action, duration }: ToastOptions = {}): number {
		const id = this.#next++;
		const toast: Toast = {
			id,
			message,
			tone,
			action,
			// Something to click or an error needs more time than a plain "done".
			duration: duration ?? (action ? 7000 : tone === 'error' ? 6000 : 2600)
		};
		// The same message twice in a row replaces the old one instead of stacking.
		const rest = this.items.filter((item) => item.message !== message);
		this.items = [...rest, toast].slice(-MAX);
		return id;
	}

	dismiss(id: number) {
		this.items = this.items.filter((item) => item.id !== id);
	}
}

export const toasts = new ToastStore();

/** Copy text and say so; resolves to false when the browser refuses. */
export async function copyText(text: string, done: string, failed: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		toasts.show(done);
		return true;
	} catch {
		toasts.show(failed, { tone: 'error' });
		return false;
	}
}
