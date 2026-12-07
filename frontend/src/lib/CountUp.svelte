<script lang="ts">
	/** Counts a figure up to its value with a springy overshoot; static for reduced motion. */
	import { onMount, untrack } from 'svelte';
	import { springBetween } from './spring.js';

	interface Props {
		/** The number to land on. */
		value: number;
		/** Formats the eased value for display; called every frame. */
		format?: (value: number) => string;
		/** Animation length in ms. */
		duration?: number;
	}

	let { value, format = (n) => String(Math.round(n)), duration = 700 }: Props = $props();

	// The server renders the final value, so the figure is right without JS.
	let shown = $state(untrack(() => value));
	// Mirrors `shown` without being reactive, so the update effect never reads its own output.
	let current = untrack(() => value);
	let frame = 0;

	function animate(from: number, to: number) {
		cancelAnimationFrame(frame);
		if (from === to) {
			current = shown = to;
			return;
		}
		const started = performance.now();
		const step = (now: number) => {
			const t = Math.min(1, (now - started) / duration);
			current = springBetween(from, to, t);
			shown = current;
			if (t < 1) frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
	}

	onMount(() => {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		animate(0, value);
		return () => cancelAnimationFrame(frame);
	});

	// Later value changes glide from wherever the figure currently is.
	let previous = untrack(() => value);
	$effect(() => {
		const next = value;
		if (next !== previous) {
			animate(current, next);
			previous = next;
		}
	});
</script>

<span class="tabular-nums">{format(shown)}</span>
