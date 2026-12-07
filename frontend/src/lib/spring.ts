/** Ease-out back: lands on the target with a small springy overshoot (~5%). */
export function spring(t: number): number {
	if (t <= 0) return 0;
	if (t >= 1) return 1;
	const c1 = 1.2;
	const c3 = c1 + 1;
	return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}

/** The eased value between two numbers at progress t (0..1); exact on the end points. */
export function springBetween(from: number, to: number, t: number): number {
	if (t >= 1) return to;
	if (t <= 0) return from;
	return from + (to - from) * spring(t);
}
