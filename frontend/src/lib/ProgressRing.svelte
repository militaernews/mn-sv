<script lang="ts">
	/** A ring that fills up. Decoration: the page says the same in words beside it. */
	import type { ClassValue } from 'svelte/elements';

	let {
		value,
		text,
		class: className
	}: {
		/** 0 to 1. */
		value: number;
		/** Shown in the middle. */
		text?: string | number;
		class?: ClassValue;
	} = $props();

	const share = $derived(Math.min(Math.max(value, 0), 1));
</script>

<svg class={['dial', className]} viewBox="0 0 44 44" aria-hidden="true">
	<circle cx="22" cy="22" r="19" />
	{#if share > 0}
		<circle
			class="value"
			cx="22"
			cy="22"
			r="19"
			pathLength="100"
			style:stroke-dashoffset={100 - share * 100}
		/>
	{/if}
	{#if text !== undefined}<text x="22" y="23">{text}</text>{/if}
</svg>

<style>
	.dial {
		flex: none;
	}
	circle {
		fill: none;
		stroke: var(--line);
		stroke-width: 4;
		transform: rotate(-90deg);
		transform-origin: 50% 50%;
	}
	.value {
		stroke: var(--accent);
		stroke-dasharray: 100;
		stroke-linecap: round;
		transition: stroke-dashoffset 500ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	text {
		fill: var(--strong);
		font-size: 14px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		text-anchor: middle;
		dominant-baseline: middle;
	}
	@media (prefers-reduced-motion: reduce) {
		.value {
			transition: none;
		}
	}
</style>
