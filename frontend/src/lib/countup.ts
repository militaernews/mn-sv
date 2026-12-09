/** Animates a number from 0 to target when the element enters the viewport. */
export interface CountUpOptions {
	value: number;
	/** Format the number for display. */
	format?: (n: number) => string;
	duration?: number;
}

const reduced = () =>
	typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function countup(node: HTMLElement, options: CountUpOptions) {
	let opts = { duration: 1200, format: (n: number) => String(Math.round(n)), ...options };
	let started = false;
	let raf = 0;

	const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

	const run = () => {
		if (started) return;
		started = true;
		if (reduced()) {
			node.textContent = opts.format(opts.value);
			return;
		}
		const start = performance.now();
		const step = (now: number) => {
			const t = Math.min(1, (now - start) / opts.duration);
			node.textContent = opts.format(opts.value * easeOut(t));
			if (t < 1) raf = requestAnimationFrame(step);
			else node.textContent = opts.format(opts.value);
		};
		raf = requestAnimationFrame(step);
	};

	// The server renders the real figure (for crawlers and no-JS); start from zero here.
	let obs: IntersectionObserver | undefined;
	if (typeof IntersectionObserver === 'undefined' || reduced()) {
		node.textContent = opts.format(opts.value);
		started = true;
	} else {
		node.textContent = opts.format(0);
		obs = new IntersectionObserver(
			(entries) => {
				if (entries.some((e) => e.isIntersecting)) {
					obs?.disconnect();
					run();
				}
			},
			{ threshold: 0.3 }
		);
		obs.observe(node);
	}

	return {
		update(next: CountUpOptions) {
			opts = { duration: 1200, format: (n: number) => String(Math.round(n)), ...next };
			if (started) node.textContent = opts.format(opts.value);
		},
		destroy() {
			obs?.disconnect();
			cancelAnimationFrame(raf);
		}
	};
}
