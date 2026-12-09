/** Subtle 3D tilt on hover with a spring return. Respects reduced motion and coarse pointers. */
export interface TiltOptions {
	/** Max rotation in degrees. Default 6. */
	max?: number;
	/** Scale on hover. Default 1.015. */
	scale?: number;
	/** Perspective in px. Default 900. */
	perspective?: number;
}

const reduced = () =>
	typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = () =>
	typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches;

export function tilt(node: HTMLElement, options: TiltOptions = {}) {
	let opts = { max: 6, scale: 1.015, perspective: 900, ...options };
	let rx = 0;
	let ry = 0;
	let tx = 0;
	let ty = 0;
	let vx = 0;
	let vy = 0;
	let raf = 0;
	let hovering = false;

	const active = () => !reduced() && finePointer();

	/** Physics runs in fixed 60 Hz steps, so the feel is the same on 60, 120 and 144 Hz screens. */
	const STEP = 1000 / 60;
	let last = 0;
	let carry = 0;

	const step = () => {
		if (hovering) {
			// Follow the target directly while hovered for responsiveness.
			rx += (tx - rx) * 0.18;
			ry += (ty - ry) * 0.18;
		} else {
			// Damped spring back to rest: a little overshoot, no abrupt snap.
			const k = 0.12;
			const d = 0.72;
			vx = (vx - rx * k) * d;
			vy = (vy - ry * k) * d;
			rx += vx;
			ry += vy;
		}
	};

	const frame = (now: number) => {
		raf = 0;
		// A background tab or a long frame must not fire a burst of catch-up steps.
		carry += Math.min(now - (last || now - STEP), 4 * STEP);
		last = now;
		while (carry >= STEP) {
			step();
			carry -= STEP;
		}
		const moving =
			hovering ||
			Math.abs(rx) > 0.01 ||
			Math.abs(ry) > 0.01 ||
			Math.abs(vx) > 0.01 ||
			Math.abs(vy) > 0.01;
		if (moving) {
			node.style.transform = `perspective(${opts.perspective}px) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) scale(${hovering ? opts.scale : 1 + (opts.scale - 1) * Math.max(0, 1 - Math.hypot(rx, ry) / opts.max)})`;
			raf = requestAnimationFrame(frame);
		} else {
			rx = ry = vx = vy = 0;
			last = carry = 0;
			node.style.transform = '';
			node.style.willChange = '';
			// Hand transitions back to the stylesheet.
			node.style.transition = '';
			delete node.dataset.tilt;
		}
	};

	const schedule = () => {
		if (!raf) raf = requestAnimationFrame(frame);
	};

	const onEnter = () => {
		if (!active()) return;
		hovering = true;
		node.dataset.tilt = 'on';
		node.style.willChange = 'transform';
		node.style.transition = 'none';
		schedule();
	};

	const onMove = (e: PointerEvent) => {
		if (!hovering || !active()) return;
		const r = node.getBoundingClientRect();
		const px = (e.clientX - r.left) / r.width - 0.5;
		const py = (e.clientY - r.top) / r.height - 0.5;
		ty = px * opts.max;
		tx = -py * opts.max;
		node.style.setProperty('--px', `${((px + 0.5) * 100).toFixed(2)}%`);
		node.style.setProperty('--py', `${((py + 0.5) * 100).toFixed(2)}%`);
		schedule();
	};

	const onLeave = () => {
		if (!hovering) return;
		hovering = false;
		tx = ty = 0;
		node.style.transition = 'border-color 150ms ease, box-shadow 150ms ease';
		schedule();
	};

	node.addEventListener('pointerenter', onEnter);
	node.addEventListener('pointermove', onMove);
	node.addEventListener('pointerleave', onLeave);

	return {
		update(next: TiltOptions = {}) {
			opts = { max: 6, scale: 1.015, perspective: 900, ...next };
		},
		destroy() {
			cancelAnimationFrame(raf);
			node.removeEventListener('pointerenter', onEnter);
			node.removeEventListener('pointermove', onMove);
			node.removeEventListener('pointerleave', onLeave);
		}
	};
}
