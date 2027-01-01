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

<svg class={['flex-none', className]} viewBox="0 0 44 44" aria-hidden="true">
	<circle
		class="fill-none stroke-line [stroke-width:4] [transform:rotate(-90deg)] [transform-origin:50%_50%]"
		cx="22"
		cy="22"
		r="19"
	/>
	{#if share > 0}
		<circle
			class="fill-none stroke-accent [stroke-width:4] [transform:rotate(-90deg)] [transform-origin:50%_50%] [stroke-dasharray:100] [stroke-linecap:round] transition-[stroke-dashoffset] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
			cx="22"
			cy="22"
			r="19"
			pathLength="100"
			style:stroke-dashoffset={100 - share * 100}
		/>
	{/if}
	{#if text !== undefined}<text
			class="fill-strong text-[14px] font-extrabold tabular-nums [text-anchor:middle] [dominant-baseline:middle]"
			x="22"
			y="23">{text}</text
		>{/if}
</svg>
