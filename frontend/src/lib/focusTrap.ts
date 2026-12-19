/**
 * Svelte action for dialog-like overlays that are not native <dialog>s:
 * keeps Tab and Shift+Tab inside the container and moves the initial focus in.
 * Native <dialog> elements opened with showModal() get this for free - use
 * this only where the markup is an ordinary element with role="dialog".
 */
const FOCUSABLE =
	'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusableIn(node: HTMLElement): HTMLElement[] {
	return Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
		(el) => el.getClientRects().length > 0
	);
}

export function focusTrap(node: HTMLElement) {
	// Pull focus in when the overlay opens, unless something inside already
	// has it (a palette input focused by its own effect, for example).
	if (!node.contains(document.activeElement)) {
		(focusableIn(node)[0] ?? node).focus();
	}

	function onKeydown(event: KeyboardEvent) {
		if (event.key !== 'Tab') return;
		const focusable = focusableIn(node);
		if (!focusable.length) {
			event.preventDefault();
			node.focus();
			return;
		}
		const first = focusable[0];
		const last = focusable[focusable.length - 1];
		const current = document.activeElement as HTMLElement | null;
		if (event.shiftKey && (current === first || !node.contains(current))) {
			event.preventDefault();
			last.focus();
		} else if (!event.shiftKey && (current === last || !node.contains(current))) {
			event.preventDefault();
			first.focus();
		}
	}

	node.addEventListener('keydown', onKeydown);
	return {
		destroy() {
			node.removeEventListener('keydown', onKeydown);
		}
	};
}
