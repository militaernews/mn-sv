/** Keyboard shortcuts: the shared list behind the "?" overview.
 *
 * Pages add their own keys while they are open, so the overview always shows what
 * works right now. */

import { untrack } from 'svelte';

export interface Shortcut {
	keys: string[];
	label: () => string;
}

class ShortcutStore {
	/** The overview is open. */
	open = $state(false);
	/** Keys of the page that is open right now. */
	page = $state.raw<Shortcut[]>([]);
	/** Set after "G": the next letter picks a page of the site. */
	jumping = $state(false);

	/** Add a page's keys; returns the clean-up, so it fits into an `$effect`. */
	register(list: Shortcut[]): () => void {
		// Untracked: the effect that registers must not depend on the list it changes.
		this.page = [...untrack(() => this.page), ...list];
		return () => {
			this.page = this.page.filter((item) => !list.includes(item));
		};
	}
}

export const shortcuts = new ShortcutStore();

/** True while a key press belongs to a field, not to a shortcut. */
export function isTyping(target: EventTarget | null): boolean {
	const element = target as HTMLElement | null;
	if (!element?.tagName) return false;
	return (
		['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName) ||
		Boolean(element.isContentEditable) ||
		// A list or menu that handles letters itself.
		Boolean(element.closest?.('[role="combobox"], [role="listbox"], [role="menu"]'))
	);
}

/** The key of a press that is meant for the page, in lower case: not typed into a field, not
 *  the second half of a "G then letter" jump and not while a dialog is open. */
export function pageKey(event: KeyboardEvent): string | null {
	if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return null;
	if (shortcuts.jumping || isTyping(event.target)) return null;
	if (document.querySelector('dialog[open]')) return null;
	return event.key.toLowerCase();
}

/** Ctrl on Windows and Linux, ⌘ on Apple devices. */
export function modKey(): string {
	if (typeof navigator === 'undefined') return 'Ctrl';
	return /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl';
}
