<script lang="ts">
	/** A world map of what Newsmix and MilitärNews collect, from the Newsmix overview figures. */
	import IconGlobe from '~icons/lucide/globe';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import {
		MAP_H,
		MAP_W,
		bubbleRadius,
		countryCentroid,
		countryPath,
		findCountry,
		project
	} from '#lib/intel/geo.js';
	import { WORLD } from '#lib/intel/world.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	/** Regions with a source count and a place on the map, biggest first. */
	const regions = $derived(
		(data.overview?.regions ?? [])
			.filter((region) => region.sources > 0)
			.map((region) => {
				const shape = findCountry(region.region);
				return { ...region, point: shape ? countryCentroid(shape) : null };
			})
			.filter((region): region is typeof region & { point: [number, number] } => !!region.point)
			.sort((a, b) => b.sources - a.sources)
	);
	const maxSources = $derived(Math.max(1, ...regions.map((region) => region.sources)));
	const stats = $derived(
		data.overview
			? [
					{ key: 'sources', label: m.intelSources(), value: String(data.overview.sources.total) },
					{
						key: 'active',
						label: m.intelActiveSources(),
						value: String(data.overview.sources.active)
					},
					{ key: 'regions', label: m.intelRegions(), value: String(data.overview.regions.length) },
					{ key: 'posts', label: m.intelPosts(), value: String(data.overview.posts.total) },
					{
						key: 'forwarded',
						label: m.intelForwarded(),
						value: String(data.overview.posts.forwarded)
					}
				]
			: []
	);
</script>

{#key localeState.value}
	<SeoHead title={m.intelTitle()} description={m.intelLead()} path="/intel" />

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 pt-10 pb-16 sm:px-6">
		<header class="max-w-2xl">
			<p
				class="flex items-center gap-2 text-xs font-bold tracking-widest text-[var(--accent)] uppercase"
			>
				<IconGlobe class="size-4" aria-hidden="true" />
				{m.intelTitle()}
			</p>
			<h1 class="mt-3 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
				{m.intelTitle()}
			</h1>
			<p class="mt-3 text-base leading-relaxed text-[var(--muted)]">{m.intelLead()}</p>
		</header>

		{#if data.overview}
			<dl class="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-5">
				{#each stats as stat (stat.key)}
					<div class="rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3">
						<dt class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
							{stat.label}
						</dt>
						<dd class="mt-1 text-2xl font-extrabold text-[var(--strong)] tabular-nums">
							{stat.value}
						</dd>
					</div>
				{/each}
			</dl>
		{/if}

		<section
			class="mt-4 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)]"
			aria-labelledby="intel-map-title"
		>
			<h2 id="intel-map-title" class="sr-only">{m.intelMapLabel()}</h2>
			<svg
				class="block h-auto w-full"
				viewBox="0 0 {MAP_W} {MAP_H}"
				role="img"
				aria-label={m.intelMapLabel()}
			>
				<g class="land">
					{#each WORLD as shape (shape.name)}
						<path d={countryPath(shape)} />
					{/each}
				</g>
				<g class="pins">
					{#each regions as region, i (region.region)}
						{@const [x, y] = project(region.point[0], region.point[1])}
						<circle
							cx={x}
							cy={y}
							r={bubbleRadius(region.sources, maxSources)}
							class="pin"
							class:hot={i < 3}
							style="--delay: {i * 0.12}s"
						>
							<title>{region.region}: {region.sources}</title>
						</circle>
					{/each}
				</g>
			</svg>
		</section>

		{#if data.overview}
			<section class="mt-8" aria-labelledby="intel-regions-title">
				<h2 id="intel-regions-title" class="text-xl font-extrabold text-[var(--strong)]">
					{m.intelByRegion()}
				</h2>
				<ul class="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
					{#each regions as region (region.region)}
						<li
							class="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2"
						>
							<span class="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--strong)]">
								{region.region}
							</span>
							<span class="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-[var(--bg-2)]">
								<span
									class="block h-full rounded-full bg-[var(--accent)]"
									style="width: {(region.sources / maxSources) * 100}%"
								></span>
							</span>
							<span
								class="w-8 shrink-0 text-right text-sm font-bold text-[var(--muted)] tabular-nums"
							>
								{region.sources}
							</span>
						</li>
					{/each}
				</ul>
			</section>
		{:else}
			<p
				class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 text-sm text-[var(--muted)]"
			>
				{m.intelEmpty()}
			</p>
		{/if}

		<SiteFooter />
	</main>
{/key}

<style>
	.land path {
		fill: color-mix(in srgb, var(--line) 65%, var(--card));
		stroke: var(--card);
		stroke-width: 0.5;
	}
	.pin {
		fill: color-mix(in srgb, var(--accent) 55%, transparent);
		stroke: var(--accent);
		stroke-width: 1.2;
		transform-box: fill-box;
		transform-origin: center;
		animation: pin-in 480ms cubic-bezier(0.2, 1.4, 0.3, 1) both;
		animation-delay: var(--delay, 0s);
	}
	.pin.hot {
		fill: color-mix(in srgb, var(--accent) 72%, transparent);
		animation:
			pin-in 480ms cubic-bezier(0.2, 1.4, 0.3, 1) both var(--delay, 0s),
			pin-pulse 2.6s ease-in-out infinite calc(480ms + var(--delay, 0s));
	}
	@keyframes pin-in {
		from {
			opacity: 0;
			transform: scale(0.2);
		}
		to {
			opacity: 1;
			transform: scale(1);
		}
	}
	@keyframes pin-pulse {
		0%,
		100% {
			opacity: 0.85;
		}
		50% {
			opacity: 1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pin,
		.pin.hot {
			animation: none;
		}
	}
</style>
