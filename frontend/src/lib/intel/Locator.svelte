<script lang="ts">
	/** Where a country lies. Every country around it leads to its own page. */
	import { localeState } from '../locale.svelte.js';
	import { regionFlag, regionName } from '../newsmix/regions.js';
	import { m } from '../paraglide/messages.js';
	import type { Surroundings } from './lands.js';

	let { place, code }: { place: Surroundings; code: string } = $props();

	const locale = $derived(localeState.value);
	const { x, y, w, h } = $derived(place.box);
	let over = $state<string | null>(null);

	const own = $derived(place.lands.find((land) => land.code === code));
	const others = $derived(place.lands.filter((land) => land.code !== code));
</script>

<div
	class="relative overflow-clip bg-[color-mix(in_oklab,var(--accent)_5%,var(--card))]"
	style:aspect-ratio="{w} / {h}"
>
	<svg
		class="absolute inset-0 h-full w-full"
		viewBox="{x} {y} {w} {h}"
		role="group"
		aria-label={m.intelAround()}
	>
		{#each others as land (land.code)}
			<a
				class="group/land focus-visible:outline-none"
				href="/intel/{land.code}"
				aria-label={regionName(land.code, locale)}
				onpointerenter={() => (over = land.code)}
				onpointerleave={() => (over = null)}
				onfocus={() => (over = land.code)}
				onblur={() => (over = null)}
			>
				{#if land.path}
					<path
						class="fill-[color-mix(in_oklab,var(--muted)_22%,var(--card))] stroke-card stroke-1 [stroke-linejoin:round] [vector-effect:non-scaling-stroke] transition-[fill,stroke,stroke-width] duration-150 ease-[ease] group-hover/land:fill-[color-mix(in_oklab,var(--accent)_45%,var(--card))] group-focus-visible/land:fill-[color-mix(in_oklab,var(--accent)_45%,var(--card))] group-focus-visible/land:stroke-strong group-focus-visible/land:[stroke-width:2px] motion-reduce:transition-none"
						d={land.path}
					/>
				{:else}
					<path
						class="fill-none stroke-[color-mix(in_oklab,var(--muted)_60%,var(--card))] [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:9px] [vector-effect:non-scaling-stroke] transition-[fill,stroke,stroke-width] duration-150 ease-[ease] group-hover/land:fill-[color-mix(in_oklab,var(--accent)_45%,var(--card))] group-focus-visible/land:stroke-strong group-focus-visible/land:[stroke-width:2px] motion-reduce:transition-none"
						d="M{land.centre[0]} {land.centre[1]}h.01"
					/>
				{/if}
			</a>
		{/each}
		{#if own}
			{#if own.path}
				<path
					class="pointer-events-none fill-accent stroke-card stroke-1 [stroke-linejoin:round] [vector-effect:non-scaling-stroke] transition-[fill] duration-150 ease-[ease] motion-reduce:transition-none"
					d={own.path}
				/>
			{:else}
				<path
					class="pointer-events-none fill-none stroke-accent [stroke-linecap:round] [stroke-width:13px] [vector-effect:non-scaling-stroke] transition-[fill] duration-150 ease-[ease] motion-reduce:transition-none"
					d="M{own.centre[0]} {own.centre[1]}h.01"
				/>
			{/if}
		{/if}
		<g aria-hidden="true" font-size={w * 0.034}>
			{#each others.filter((land) => land.flag) as land (land.code)}
				<text
					class="pointer-events-none [text-anchor:middle] [dominant-baseline:central]"
					x={land.centre[0]}
					y={land.centre[1]}>{regionFlag(land.code) ?? ''}</text
				>
			{/each}
		</g>
	</svg>
	{#if over}
		<p
			class="pointer-events-none absolute bottom-[0.6rem] left-[0.6rem] rounded-[0.6rem] border border-line bg-card px-[0.6rem] py-[0.2rem] text-[0.8rem] font-bold text-strong"
			aria-hidden="true"
		>
			{regionFlag(over)}
			{regionName(over, locale)}
		</p>
	{/if}
</div>
