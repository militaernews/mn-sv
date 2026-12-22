import { tick } from 'svelte';

let latest: ViewTransition | undefined;

/** Changes the colours of the page in a circle that opens from the pressed control. Without
 *  motion (or without support) they just change. The styles are in ThemeChoice.svelte. */
export async function recolour(origin: Element, change: () => void) {
	const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	if (calm || !document.startViewTransition) return change();

	const root = document.documentElement;
	const { left, top, width, height } = origin.getBoundingClientRect();
	const x = left + width / 2;
	const y = top + height / 2;
	const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

	root.dataset.recolour = '';
	const transition = document.startViewTransition(async () => {
		change();
		await tick();
	});
	latest = transition;
	try {
		await transition.ready;
		root.animate(
			{ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
			{
				duration: 320,
				easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
				pseudoElement: '::view-transition-new(root)'
			}
		);
		await transition.finished;
	} catch {
		// Skipped, for example by the next change: the colours have changed all the same.
	} finally {
		if (latest === transition) delete root.dataset.recolour;
	}
}
