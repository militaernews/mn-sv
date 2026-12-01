<script lang="ts">
	import { page } from '$app/state';
	import {
		DEFAULT_CHART_WATERMARK,
		normalizeChartWatermark,
		watermarkAspect,
		watermarkSrc,
		type ChartWatermark,
		type WatermarkPosition
	} from '#lib/brandWatermark.js';

	let {
		watermark,
		height = 28,
		panel = false,
		class: className = ''
	}: {
		/** Explicit setting (the brand editor preview); otherwise the page's configured one. */
		watermark?: ChartWatermark;
		/** Rendered height in px. */
		height?: number;
		/** Draw on a solid navy tab (geo maps), rounded towards the inside. */
		panel?: boolean;
		class?: string;
	} = $props();

	const config = $derived(
		watermark ??
			(page.data?.watermark
				? normalizeChartWatermark(page.data.watermark)
				: DEFAULT_CHART_WATERMARK)
	);
	const src = $derived(watermarkSrc(config.asset));
	const CORNERS: Record<WatermarkPosition, string> = {
		'top-left': 'top-0 left-0 rounded-br-lg',
		'top-right': 'top-0 right-0 rounded-bl-lg',
		'bottom-left': 'bottom-0 left-0 rounded-tr-lg',
		'bottom-right': 'bottom-0 right-0 rounded-tl-lg'
	};
</script>

{#if src}
	{#each config.positions as position, index (position)}
		<div
			class="pointer-events-none absolute z-10 px-3 py-2 {CORNERS[position]} {panel
				? 'bg-[#06142a]'
				: ''} {className}"
			data-watermark={config.asset}
			data-corner={position}
		>
			<!-- One copy is enough for screen readers. -->
			<img
				{src}
				alt={index === 0 ? 'MilitärNews' : ''}
				style:height="{height}px"
				style:width="{height * watermarkAspect(config.asset)}px"
				style:opacity={config.opacity}
				draggable="false"
			/>
		</div>
	{/each}
{/if}
