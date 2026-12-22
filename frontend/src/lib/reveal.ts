/** Scroll-triggered entrance animation. Add `use:reveal` to fade an element in when it enters
 *  the viewport; pass `{ delay, y, scale }` for stagger and motion. Respects reduced motion. */
export interface RevealOptions {
	/** Delay before the transition starts, in ms. Use for stagger. */
	delay?: number;
	/** Starting Y offset in px (positive moves down). Default 18. */
	y?: number;
	/** Starting scale. Default 1. */
	scale?: number;
	/** Fraction of the element that must be visible. Default 0.15. */
	threshold?: number;
	/** Animate only the first time it enters. Default true. */
	once?: boolean;
}

const reduced = () =>
	typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function reveal(node: HTMLElement, options: RevealOptions = {}) {
	let opts = { once: true, threshold: 0.15, y: 18, scale: 1, delay: 0, ...options };

	let settle: ReturnType<typeof setTimeout> | undefined;
	/** Hand opacity, transform and transitions back to the stylesheet, so hover effects work. */
	const clear = () => {
		node.style.opacity = '';
		node.style.transform = '';
		node.style.transition = '';
	};

	const apply = (visible: boolean) => {
		clearTimeout(settle);
		if (reduced()) {
			clear();
			return;
		}
		node.style.transition = visible
			? `opacity 520ms cubic-bezier(0.22, 1, 0.36, 1) ${opts.delay}ms, transform 520ms cubic-bezier(0.22, 1, 0.36, 1) ${opts.delay}ms`
			: 'none';
		node.style.opacity = visible ? '1' : '0';
		node.style.transform = visible ? 'none' : `translateY(${opts.y}px) scale(${opts.scale})`;
		if (visible) settle = setTimeout(clear, opts.delay + 560);
	};

	if (reduced() || typeof IntersectionObserver === 'undefined') {
		apply(true);
		return { destroy() {} };
	}

	apply(false);
	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (entry.isIntersecting) {
					apply(true);
					if (opts.once) observer.disconnect();
				} else if (!opts.once) {
					apply(false);
				}
			}
		},
		{ threshold: opts.threshold }
	);
	observer.observe(node);

	return {
		update(next: RevealOptions = {}) {
			opts = { once: true, threshold: 0.15, y: 18, scale: 1, delay: 0, ...next };
		},
		destroy() {
			clearTimeout(settle);
			observer.disconnect();
		}
	};
}

/** The same entrance animation as an attachment: `{@attach revealing({ y: 20 })}`. */
export const revealing = (options?: RevealOptions) => (node: HTMLElement) =>
	reveal(node, options).destroy;
