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

<div class="locator" style:aspect-ratio="{w} / {h}">
	<svg viewBox="{x} {y} {w} {h}" role="group" aria-label={m.intelAround()}>
		{#each others as land (land.code)}
			<a
				href="/intel/{land.code}"
				aria-label={regionName(land.code, locale)}
				onpointerenter={() => (over = land.code)}
				onpointerleave={() => (over = null)}
				onfocus={() => (over = land.code)}
				onblur={() => (over = null)}
			>
				{#if land.path}
					<path d={land.path} />
				{:else}
					<path d="M{land.centre[0]} {land.centre[1]}h.01" class="dot" />
				{/if}
			</a>
		{/each}
		{#if own}
			<path
				d={own.path || `M${own.centre[0]} ${own.centre[1]}h.01`}
				class={['own', !own.path && 'dot']}
			/>
		{/if}
		<g aria-hidden="true" font-size={w * 0.034}>
			{#each others.filter((land) => land.flag) as land (land.code)}
				<text x={land.centre[0]} y={land.centre[1]}>{regionFlag(land.code) ?? ''}</text>
			{/each}
		</g>
	</svg>
	{#if over}
		<p aria-hidden="true">{regionFlag(over)} {regionName(over, locale)}</p>
	{/if}
</div>

<style>
	.locator {
		position: relative;
		overflow: clip;
		background: color-mix(in oklab, var(--accent) 5%, var(--card));
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	path {
		fill: color-mix(in oklab, var(--muted) 22%, var(--card));
		stroke: var(--card);
		stroke-width: 1px;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
		transition: fill 150ms ease;
	}
	.dot {
		fill: none;
		stroke: color-mix(in oklab, var(--muted) 60%, var(--card));
		stroke-linecap: round;
		stroke-width: 9px;
	}
	.own {
		fill: var(--accent);
		pointer-events: none;
	}
	.own.dot {
		fill: none;
		stroke: var(--accent);
		stroke-width: 13px;
	}
	a:hover path,
	a:focus-visible path {
		fill: color-mix(in oklab, var(--accent) 45%, var(--card));
	}
	a:focus-visible {
		outline: none;
	}
	a:focus-visible path {
		stroke: var(--strong);
		stroke-width: 2px;
	}
	text {
		text-anchor: middle;
		dominant-baseline: central;
		pointer-events: none;
	}
	p {
		position: absolute;
		bottom: 0.6rem;
		left: 0.6rem;
		border: 1px solid var(--line);
		border-radius: 0.6rem;
		background: var(--card);
		padding: 0.2rem 0.6rem;
		font-size: 0.8rem;
		font-weight: 700;
		pointer-events: none;
		color: var(--strong);
	}
	@media (prefers-reduced-motion: reduce) {
		path {
			transition: none;
		}
	}
</style>
