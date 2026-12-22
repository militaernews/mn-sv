<script lang="ts">
	/** A chart as a small picture without text, for choosing a type or a saved chart. */
	import { PICTURE } from './colour.js';
	import { pathOf } from './marks.js';
	import type { ChartDoc } from './model.js';
	import { layoutScene } from './scene.js';

	let {
		doc,
		width = 160,
		height = 96
	}: { doc: ChartDoc; width?: number; height?: number } = $props();

	const scene = $derived(
		layoutScene({ ...doc, focus: null }, { mini: true, size: { width, height } })
	);
</script>

<svg viewBox="0 0 {width} {height}" aria-hidden="true">
	{#each scene.marks as mark (`${mark.kind} ${mark.id}`)}
		{#if mark.kind === 'line'}
			<path
				d={pathOf(mark)}
				fill="none"
				stroke={mark.stroke}
				stroke-width={mark.width}
				stroke-linejoin="round"
				stroke-linecap="round"
				opacity={mark.opacity}
			/>
		{:else if mark.kind !== 'text'}
			<path
				d={pathOf(mark)}
				fill={mark.fill}
				stroke={mark.kind === 'dot' ? PICTURE.background : undefined}
				stroke-width={mark.kind === 'dot' ? mark.ringWidth : undefined}
				opacity={mark.opacity}
			/>
		{/if}
	{/each}
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		height: auto;
	}
</style>
