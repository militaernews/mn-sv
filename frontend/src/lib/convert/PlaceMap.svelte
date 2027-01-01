<script lang="ts">
	/** Where on earth a place is, drawn from outlines that come with the site: no map service
	 *  learns what somebody is looking at. The view flies to one place or fits two. */
	import type { LatLon } from '../coords.js';
	import { m } from '../paraglide/messages.js';
	import { landPath, place, shortestWay, viewOf, WORLD_SIZE } from './worldMap.js';

	let { from, to = null }: { from: LatLon; to?: LatLon | null } = $props();

	const HEIGHT = 260;
	let width = $state(640);

	let land = $state('');
	let failed = $state(false);
	$effect(() => {
		import('../intel/world.js').then(
			({ WORLD }) => (land = landPath(WORLD)),
			// Offline or a new version of the site: the values below work without the picture.
			() => (failed = true)
		);
	});

	const way = $derived(to ? shortestWay(from, to) : [from]);
	const view = $derived(viewOf(way, width, HEIGHT));
	const camera = $derived(
		`translate(${width / 2 - view.x * view.scale}px, ${HEIGHT / 2 - view.y * view.scale}px) scale(${view.scale})`
	);
	const ends = $derived(to ? [way[0], way[way.length - 1]] : way);
	const line = $derived(
		way.map((point) => place(point).map((value) => value.toFixed(2))).join('L')
	);
	/** Every 15 degrees, for a feeling of scale. */
	const grid = Array.from({ length: 11 }, (_, i) => (i - 5) * 15);
	const meridians = Array.from({ length: 24 }, (_, i) => (i - 12) * 15);
</script>

{#if !failed}
	<figure>
		<div
			class="h-[260px] overflow-hidden rounded-2xl border border-line bg-page-2"
			bind:clientWidth={width}
		>
			<svg
				class="block w-full"
				viewBox="0 0 {width} {HEIGHT}"
				height={HEIGHT}
				role="img"
				aria-label={m.convMapLabel()}
			>
				<g
					class="origin-top-left transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
					style:transform={camera}
				>
					<!-- The world three times side by side, so nothing ends at the date line. -->
					{#each [-WORLD_SIZE, 0, WORLD_SIZE] as shift (shift)}
						<g transform="translate({shift} 0)">
							{#each grid as lat (lat)}
								{const y = $derived(place({ lat, lon: 0 })[1])}
								<line
									class="[stroke:var(--line)] [stroke-width:1] [vector-effect:non-scaling-stroke]"
									x1="0"
									x2={WORLD_SIZE}
									y1={y}
									y2={y}
								/>
							{/each}
							{#each meridians as lon (lon)}
								{const x = $derived(place({ lat: 0, lon })[0])}
								<line
									class="[stroke:var(--line)] [stroke-width:1] [vector-effect:non-scaling-stroke]"
									x1={x}
									x2={x}
									y1="0"
									y2={WORLD_SIZE}
								/>
							{/each}
							{#if land}<path
									class="[fill:color-mix(in_srgb,var(--accent)_26%,var(--card))] [stroke:color-mix(in_srgb,var(--accent)_26%,var(--card))] [stroke-width:1] [stroke-linejoin:round] [vector-effect:non-scaling-stroke] motion-safe:animate-[map-appear_300ms_ease-out]"
									d={land}
								/>{/if}
						</g>
					{/each}
					{#if to}
						{#key line}<path
								class="[fill:none] [stroke:var(--strong)] [stroke-width:2.5] [stroke-linecap:round] [vector-effect:non-scaling-stroke] motion-safe:animate-[map-appear_400ms_ease-out]"
								pathLength="1"
								d="M{line}"
							/>{/key}
					{/if}
					{#each ends as end, index (index)}
						{const [x, y] = $derived(place(end))}
						<g
							class="origin-top-left transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
							style:transform="translate({x}px, {y}px) scale({1 / view.scale})"
						>
							<circle
								class="[fill:var(--accent)] opacity-25 motion-safe:animate-[map-pulse_2.4s_ease-out_2]"
								r="15"
							/>
							<circle
								class="[fill:var(--accent)] [stroke:var(--card)] [stroke-width:2.5]"
								r={index ? 5 : 6.5}
							/>
							{#if to}<text
									class="[fill:var(--strong)] [stroke:var(--card)] [stroke-width:3] [paint-order:stroke] text-[14px] font-extrabold [text-anchor:middle]"
									y="-12">{index ? 'B' : 'A'}</text
								>{/if}
						</g>
					{/each}
				</g>
			</svg>
		</div>
		<figcaption class="mt-[0.4rem] text-[0.8rem] text-muted">{m.convMapNote()}</figcaption>
	</figure>
{/if}

<style>
	@keyframes -global-map-appear {
		from {
			opacity: 0;
		}
	}
	@keyframes -global-map-pulse {
		0% {
			transform: scale(0.4);
			opacity: 0.6;
		}
		70%,
		100% {
			transform: scale(1.8);
			opacity: 0;
		}
	}
</style>
