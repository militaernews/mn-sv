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

<svg viewBox="0 0 400 200" class="block size-full" aria-hidden="true">
	<rect width="400" height="200" class="fill-page-2" />
	<g class="fill-none stroke-accent [stroke-opacity:0.2] [stroke-width:1.5]">
		{#each [40, 72, 104, 136, 168, 200] as r (r)}
			<circle cx="200" cy="100" {r} />
		{/each}
		<line x1="0" y1="100" x2="400" y2="100" />
		<line x1="200" y1="0" x2="200" y2="200" />
	</g>
	<g class="[transform-origin:200px_100px] motion-safe:animate-[art-sweep_7s_linear_infinite]">
		<path d="M200 100 L200 -120 A220 220 0 0 1 355 -56 Z" class="fill-accent [fill-opacity:0.1]" />
		<line
			x1="200"
			y1="100"
			x2="355"
			y2="-56"
			class="stroke-accent [stroke-opacity:0.5] [stroke-width:1.5]"
		/>
	</g>
	{#each shown as [x, y], index (index)}
		<g style:--i={index}>
			<circle
				class={[
					'fill-none stroke-accent opacity-0 [stroke-width:1.5] [transform-box:fill-box] [transform-origin:center]',
					index === active
						? 'motion-safe:animate-[art-ping_1s_ease-out_infinite]'
						: 'motion-safe:animate-[art-ping_3.5s_ease-out_infinite] motion-safe:[animation-delay:calc(var(--i)*0.7s)]'
				]}
				cx={x}
				cy={y}
				r="5"
			/>
			<circle
				class={[
					'fill-accent [transform-box:fill-box] [transform-origin:center] [transition:transform_200ms_cubic-bezier(0.2,1.4,0.4,1),opacity_150ms_ease]',
					index === active ? '[transform:scale(1.7)] opacity-100' : 'opacity-75'
				]}
				cx={x}
				cy={y}
				r="4.5"
			/>
		</g>
		{#if index === active}
			<line
				class="stroke-accent [stroke-dasharray:1] [stroke-width:2] motion-safe:animate-[art-beam_260ms_ease-out_both]"
				x1="200"
				y1="100"
				x2={x}
				y2={y}
				pathLength="1"
			/>
		{/if}
	{/each}
	{#if lost}
		<text
			x="200"
			y="128"
			text-anchor="middle"
			class="fill-strong text-[84px] font-black [font-family:var(--font-display)]">?</text
		>
	{:else}
		<g
			class="fill-none stroke-strong [stroke-linecap:round] [stroke-width:7]"
			transform="translate(176 76)"
		>
			<path d="M10 38 L38 10 M38 38 L10 10" />
			<circle cx="24" cy="24" r="34" class="stroke-accent [stroke-opacity:0.4] [stroke-width:4]" />
		</g>
	{/if}
</svg>

<style>
	@keyframes -global-art-sweep {
		to {
			transform: rotate(1turn);
		}
	}
	@keyframes -global-art-ping {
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
	@keyframes -global-art-beam {
		from {
			stroke-dashoffset: 1;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
</style>
