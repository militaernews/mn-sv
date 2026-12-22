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
		<div class="sea" bind:clientWidth={width}>
			<svg viewBox="0 0 {width} {HEIGHT}" height={HEIGHT} role="img" aria-label={m.convMapLabel()}>
				<g class="camera" style:transform={camera}>
					<!-- The world three times side by side, so nothing ends at the date line. -->
					{#each [-WORLD_SIZE, 0, WORLD_SIZE] as shift (shift)}
						<g transform="translate({shift} 0)">
							{#each grid as lat (lat)}
								{const y = $derived(place({ lat, lon: 0 })[1])}
								<line x1="0" x2={WORLD_SIZE} y1={y} y2={y} />
							{/each}
							{#each meridians as lon (lon)}
								{const x = $derived(place({ lat: 0, lon })[0])}
								<line x1={x} x2={x} y1="0" y2={WORLD_SIZE} />
							{/each}
							{#if land}<path class="land" d={land} />{/if}
						</g>
					{/each}
					{#if to}
						{#key line}<path class="way" pathLength="1" d="M{line}" />{/key}
					{/if}
					{#each ends as end, index (index)}
						{const [x, y] = $derived(place(end))}
						<g class="pin" style:transform="translate({x}px, {y}px) scale({1 / view.scale})">
							<circle class="halo" r="15" />
							<circle class="dot" r={index ? 5 : 6.5} />
							{#if to}<text y="-12">{index ? 'B' : 'A'}</text>{/if}
						</g>
					{/each}
				</g>
			</svg>
		</div>
		<figcaption>{m.convMapNote()}</figcaption>
	</figure>
{/if}

<style>
	.sea {
		overflow: hidden;
		height: 260px;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--bg-2);
	}
	svg {
		display: block;
		width: 100%;
	}
	.camera,
	.pin {
		transform-origin: 0 0;
		transition: transform 700ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	line {
		stroke: var(--line);
		stroke-width: 1;
		vector-effect: non-scaling-stroke;
	}
	.land {
		fill: color-mix(in srgb, var(--accent) 26%, var(--card));
		/* The same colour as the area closes the hairlines between countries. */
		stroke: color-mix(in srgb, var(--accent) 26%, var(--card));
		stroke-width: 1;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
	.way {
		fill: none;
		stroke: var(--strong);
		stroke-width: 2.5;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}
	.halo {
		fill: var(--accent);
		opacity: 0.25;
	}
	.dot {
		fill: var(--accent);
		stroke: var(--card);
		stroke-width: 2.5;
	}
	text {
		fill: var(--strong);
		stroke: var(--card);
		stroke-width: 3;
		paint-order: stroke;
		font-size: 14px;
		font-weight: 800;
		text-anchor: middle;
	}
	figcaption {
		margin-top: 0.4rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	@media (prefers-reduced-motion: no-preference) {
		.land {
			animation: appear 300ms ease-out;
		}
		.way {
			animation: appear 400ms ease-out;
		}
		.halo {
			animation: pulse 2.4s ease-out 2;
		}
	}
	@keyframes appear {
		from {
			opacity: 0;
		}
	}
	@keyframes pulse {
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
	@media (prefers-reduced-motion: reduce) {
		.camera,
		.pin {
			transition: none;
		}
	}
</style>
