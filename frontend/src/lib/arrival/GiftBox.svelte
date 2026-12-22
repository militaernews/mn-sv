<script lang="ts">
	/** The wrapped gift. The lid lifts and what was in it comes up; nothing moves after that. */
	import type { Snippet } from 'svelte';

	interface Props {
		phase: 'closed' | 'opening' | 'open';
		/** What was in it. */
		children?: Snippet;
	}
	let { phase, children }: Props = $props();
</script>

<div class={['gift', phase]}>
	<svg viewBox="0 0 200 150" aria-hidden="true">
		<ellipse class="shade" cx="100" cy="143" rx="72" ry="6" />
		<rect class="inside" x="44" y="66" width="112" height="16" rx="4" />
	</svg>
	{#if phase === 'open'}<div class="content">{@render children?.()}</div>{/if}
	<svg viewBox="0 0 200 150" aria-hidden="true">
		<rect class="box" x="40" y="74" width="120" height="66" rx="9" />
		<rect class="band" x="91" y="74" width="18" height="66" />
		<g class="lid">
			<path class="bow" d="M100 52C88 26 60 24 62 40c1 10 20 13 38 12Z" />
			<path class="bow" d="M100 52c12-26 40-28 38-12-1 10-20 13-38 12Z" />
			<rect class="top" x="33" y="52" width="134" height="25" rx="7" />
			<rect class="band" x="91" y="52" width="18" height="25" />
			<rect class="knot" x="92" y="43" width="16" height="13" rx="5" />
		</g>
	</svg>
</div>

<style>
	.gift {
		--paper: color-mix(in oklab, var(--accent) 26%, var(--card));
		position: relative;
		flex: none;
		width: 12.5rem;
		aspect-ratio: 200 / 150;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.shade {
		fill: color-mix(in oklab, var(--strong) 12%, transparent);
	}
	.inside {
		fill: color-mix(in oklab, var(--accent) 55%, black);
	}
	.box {
		fill: var(--paper);
	}
	.top {
		fill: color-mix(in oklab, var(--accent) 36%, var(--card));
	}
	.band,
	.knot {
		fill: var(--accent);
	}
	.bow {
		fill: none;
		stroke: var(--accent);
		stroke-width: 7;
		stroke-linejoin: round;
	}
	.lid {
		transform-box: fill-box;
		transform-origin: 50% 100%;
	}
	.opening .lid {
		animation: loosen 420ms ease-in-out infinite alternate;
	}
	.open .lid {
		opacity: 0;
		transform: translate(-18%, -60%) rotate(-16deg);
		animation: lift 380ms cubic-bezier(0.3, 0, 0.6, 1) backwards;
	}
	.content {
		position: absolute;
		inset: -4% 0 auto;
		display: grid;
		justify-content: center;
		animation: emerge 520ms cubic-bezier(0.22, 1, 0.36, 1) 160ms backwards;
	}
	@keyframes loosen {
		from {
			transform: rotate(-1.4deg);
		}
		to {
			transform: translateY(-3%) rotate(1.4deg);
		}
	}
	@keyframes lift {
		from {
			opacity: 1;
			transform: none;
		}
		60% {
			opacity: 1;
		}
	}
	@keyframes emerge {
		from {
			opacity: 0;
			transform: translateY(55%) scale(0.86);
		}
	}
	/* Landscape phones: the button below has to stay in view. */
	@media (max-height: 30rem) {
		.gift {
			width: 9.5rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.opening .lid,
		.open .lid,
		.content {
			animation: none;
		}
	}
</style>
