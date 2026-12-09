/** Gentle magnetic pull toward the pointer with a damped spring return. */
export interface MagneticOptions {
	/** Max translation in px. Default 6. */
	strength?: number;
	/** Hit area padding in px around the element. Default 18. */
	radius?: number;
}

const reduced = () =>
	typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = () =>
	typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches;

export function magnetic(node: HTMLElement, options: MagneticOptions = {}) {
	let opts = { strength: 6, radius: 18, ...options };
	let x = 0,
		y = 0,
		tx = 0,
		ty = 0,
		vx = 0,
		vy = 0;
	let raf = 0;
	let active = false;

	const ok = () => !reduced() && finePointer();

	/** Fixed 60 Hz physics steps: the same feel on every refresh rate. */
	const STEP = 1000 / 60;
	let last = 0;
	let carry = 0;
	const step = () => {
		if (active) {
			x += (tx - x) * 0.2;
			y += (ty - y) * 0.2;
		} else {
			const k = 0.14;
			const d = 0.68;
			vx = (vx - x * k) * d;
			vy = (vy - y * k) * d;
			x += vx;
			y += vy;
		}
	};

	const frame = (now: number) => {
		raf = 0;
		carry += Math.min(now - (last || now - STEP), 4 * STEP);
		last = now;
		while (carry >= STEP) {
			step();
			carry -= STEP;
		}
		const moving =
			active ||
			Math.abs(x) > 0.05 ||
			Math.abs(y) > 0.05 ||
			Math.abs(vx) > 0.05 ||
			Math.abs(vy) > 0.05;
		if (moving) {
			node.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
			raf = requestAnimationFrame(frame);
		} else {
			x = y = vx = vy = 0;
			last = carry = 0;
			node.style.transform = '';
			node.style.willChange = '';
		}
	};

	const schedule = () => {
		if (!raf) raf = requestAnimationFrame(frame);
	};

	const onMove = (e: PointerEvent) => {
		if (!ok()) return;
		const r = node.getBoundingClientRect();
		const cx = r.left + r.width / 2;
		const cy = r.top + r.height / 2;
		const dx = e.clientX - cx;
		const dy = e.clientY - cy;
		const dist = Math.hypot(dx, dy);
		const maxDist = Math.max(r.width, r.height) / 2 + opts.radius;
		if (dist < maxDist) {
			if (!active) {
				active = true;
				node.style.willChange = 'transform';
				node.style.transition = 'none';
			}
			const pull = 1 - dist / maxDist;
			tx = dx * pull * (opts.strength / Math.max(r.width, r.height)) * 2;
			ty = dy * pull * (opts.strength / Math.max(r.height, r.width)) * 2;
			// clamp
			tx = Math.max(-opts.strength, Math.min(opts.strength, tx));
			ty = Math.max(-opts.strength, Math.min(opts.strength, ty));
			schedule();
		} else if (active) {
			active = false;
			tx = ty = 0;
			node.style.transition = '';
			schedule();
		}
	};

	const onLeave = () => {
		if (!active) return;
		active = false;
		tx = ty = 0;
		node.style.transition = '';
		schedule();
	};

	window.addEventListener('pointermove', onMove, { passive: true });
	node.addEventListener('pointerleave', onLeave);

	return {
		update(next: MagneticOptions = {}) {
			opts = { strength: 6, radius: 18, ...next };
		},
		destroy() {
			cancelAnimationFrame(raf);
			window.removeEventListener('pointermove', onMove);
			node.removeEventListener('pointerleave', onLeave);
		}
	};
}
