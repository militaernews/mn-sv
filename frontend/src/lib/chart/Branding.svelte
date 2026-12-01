<script lang="ts">
	import { page } from '$app/state';
	import Watermark from '#lib/brand/Watermark.svelte';
	import { DEFAULT_CHART_WATERMARK, normalizeChartWatermark } from '#lib/brandWatermark.js';

	let { isMobile }: { isMobile: boolean } = $props();

	const config = $derived(
		page.data?.watermark ? normalizeChartWatermark(page.data.watermark) : DEFAULT_CHART_WATERMARK
	);
	// The about link would collide with a top-right watermark (mobile shows none), and "none" means unbranded.
	const showLink = $derived(
		config.asset !== 'none' && (isMobile || !config.positions.includes('top-right'))
	);
</script>

{#if showLink}
	<div
		class="pointer-events-auto absolute top-0 right-0 z-10 flex items-center gap-2 px-3 py-2 text-xl font-semibold"
		style:font-family="'HP Simplified', sans-serif"
	>
		<a href="/about" aria-label="About" class="link link-hover">
			<span style="color:#00ff00">Militär</span><span class="text-white">News</span>
		</a>
	</div>
{/if}

{#if !isMobile}
	<Watermark watermark={config} height={24} />
{/if}
