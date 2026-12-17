/** Pauses the CSS animations inside an element while it is scrolled out of view.
 *  Add `use:pauseOffscreen` to a decorative block with looping animations (radar sweeps,
 *  orbits, pulses): it sets `data-offscreen` while hidden, and `app.css` pauses every animation
 *  below that attribute, so the browser stops repainting it. */
export function pauseOffscreen(node: Element, options: { rootMargin?: string } = {}) {
	if (typeof IntersectionObserver === 'undefined') return { destroy() {} };
	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) node.toggleAttribute('data-offscreen', !entry.isIntersecting);
		},
		{ rootMargin: options.rootMargin ?? '64px' }
	);
	observer.observe(node);
	return {
		destroy() {
			observer.disconnect();
			node.removeAttribute('data-offscreen');
		}
	};
}
