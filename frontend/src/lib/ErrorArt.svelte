<script lang="ts">
	/** Radar for the error page: a turning sweep, and one blip per suggested page.
	 *  The blip of the suggestion under the pointer or focus answers with a ping. */
	let {
		lost = false,
		blips = 4,
		active = -1
	}: {
		lost?: boolean;
		/** How many blips to show; one per suggestion. */
		blips?: number;
		/** The suggestion that is pointed at, or -1. */
		active?: number;
	} = $props();

	/** Places on the rings that stay clear of the sign in the middle. */
	const SPOTS = [
		[118, 60],
		[286, 72],
		[132, 146],
		[292, 140],
		[86, 106],
		[322, 104]
	] as const;
	const shown = $derived(SPOTS.slice(0, Math.max(0, Math.min(blips, SPOTS.length))));
</script>

<svg viewBox="0 0 400 200" class="art" aria-hidden="true">
	<rect width="400" height="200" fill="var(--bg-2)" />
	<g class="rings">
		{#each [40, 72, 104, 136, 168, 200] as r (r)}
			<circle cx="200" cy="100" {r} />
		{/each}
		<line x1="0" y1="100" x2="400" y2="100" />
		<line x1="200" y1="0" x2="200" y2="200" />
	</g>
	<g class="sweep">
		<path d="M200 100 L200 -120 A220 220 0 0 1 355 -56 Z" />
		<line x1="200" y1="100" x2="355" y2="-56" />
	</g>
	{#each shown as [x, y], index (index)}
		<g class={['blip', index === active && 'is-active']} style:--i={index}>
			<circle class="ping" cx={x} cy={y} r="5" />
			<circle class="dot" cx={x} cy={y} r="4.5" />
		</g>
		{#if index === active}
			<line class="beam" x1="200" y1="100" x2={x} y2={y} pathLength="1" />
		{/if}
	{/each}
	{#if lost}
		<text x="200" y="128" text-anchor="middle" class="sign">?</text>
	{:else}
		<g class="cross" transform="translate(176 76)">
			<path d="M10 38 L38 10 M38 38 L10 10" />
			<circle cx="24" cy="24" r="34" />
		</g>
	{/if}
</svg>

<style>
	.art {
		display: block;
		width: 100%;
		height: 100%;
	}
	.rings circle,
	.rings line {
		fill: none;
		stroke: var(--accent);
		stroke-opacity: 0.2;
		stroke-width: 1.5;
	}
	.sweep {
		transform-origin: 200px 100px;
	}
	.sweep path {
		fill: var(--accent);
		fill-opacity: 0.1;
	}
	.sweep line {
		stroke: var(--accent);
		stroke-opacity: 0.5;
		stroke-width: 1.5;
	}
	.dot {
		fill: var(--accent);
		opacity: 0.75;
		transform-box: fill-box;
		transform-origin: center;
		transition:
			transform 200ms cubic-bezier(0.2, 1.4, 0.4, 1),
			opacity 150ms ease;
	}
	.ping {
		fill: none;
		stroke: var(--accent);
		stroke-width: 1.5;
		opacity: 0;
		transform-box: fill-box;
		transform-origin: center;
	}
	.is-active .dot {
		opacity: 1;
		transform: scale(1.7);
	}
	.beam {
		stroke: var(--accent);
		stroke-width: 2;
		stroke-dasharray: 1;
	}
	.sign {
		font-family: var(--font-display);
		font-size: 84px;
		font-weight: 900;
		fill: var(--strong);
	}
	.cross {
		fill: none;
		stroke: var(--strong);
		stroke-width: 7;
		stroke-linecap: round;
	}
	.cross circle {
		stroke: var(--accent);
		stroke-opacity: 0.4;
		stroke-width: 4;
	}
	@media (prefers-reduced-motion: no-preference) {
		.sweep {
			animation: sweep 7s linear infinite;
		}
		.ping {
			animation: ping 3.5s ease-out infinite;
			animation-delay: calc(var(--i) * 0.7s);
		}
		.is-active .ping {
			animation-duration: 1s;
			animation-delay: 0s;
		}
		.beam {
			animation: beam 260ms ease-out both;
		}
	}
	@keyframes sweep {
		to {
			transform: rotate(1turn);
		}
	}
	@keyframes ping {
		0% {
			opacity: 0.8;
			transform: scale(1);
		}
		70%,
		100% {
			opacity: 0;
			transform: scale(4);
		}
	}
	@keyframes beam {
		from {
			stroke-dashoffset: 1;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
</style>
