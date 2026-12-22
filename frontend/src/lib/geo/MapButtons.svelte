<script lang="ts">
	/** Zoom, everything at once, relief and the base map. */
	import { m } from '#lib/paraglide/messages.js';
	import IconFit from '~icons/lucide/maximize';
	import IconLayers from '~icons/lucide/layers';
	import IconMinus from '~icons/lucide/minus';
	import IconNorth from '~icons/lucide/navigation';
	import IconPlus from '~icons/lucide/plus';
	import IconRelief from '~icons/lucide/mountain';
	import BasePicker from './BasePicker.svelte';
	import { maps } from './maps.svelte.js';
	import { stage } from './stage.svelte.js';

	const { map, camera, extras } = $derived(stage);
	const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	const zoom = (step: number) =>
		map?.easeTo({ zoom: camera.zoom + step, duration: calm() ? 0 : 250 });

	function relief() {
		const three = !extras.three;
		stage.extras = { ...extras, three };
		// The style has to know the relief before the camera may tilt.
		requestAnimationFrame(() =>
			map?.easeTo({
				pitch: three ? 58 : 0,
				bearing: three ? camera.bearing : 0,
				duration: calm() ? 0 : 700
			})
		);
	}
</script>

<div class="buttons">
	{#if Math.abs(camera.bearing) > 0.5}
		<button
			type="button"
			class="round"
			aria-label={m.geoNorth()}
			title={m.geoNorth()}
			onclick={() => map?.easeTo({ bearing: 0, duration: calm() ? 0 : 300 })}
		>
			<span style:transform="rotate({-camera.bearing - 45}deg)"
				><IconNorth aria-hidden="true" /></span
			>
		</button>
	{/if}
	<div class="pile">
		<button type="button" popovertarget="geo-bases" aria-label={m.geoBase()} title={m.geoBase()}>
			<IconLayers aria-hidden="true" />
		</button>
		<button
			type="button"
			aria-label={m.geoRelief()}
			title={m.geoRelief()}
			aria-pressed={extras.three}
			onclick={relief}
		>
			<IconRelief aria-hidden="true" />
		</button>
		{#if maps.doc.items.length}
			<button
				type="button"
				aria-label={m.geoShowAll()}
				title={m.geoShowAll()}
				onclick={() => stage.show()}
			>
				<IconFit aria-hidden="true" />
			</button>
		{/if}
	</div>
	<div class="pile zoom">
		<button type="button" aria-label={m.geoZoomIn()} title={m.geoZoomIn()} onclick={() => zoom(1)}>
			<IconPlus aria-hidden="true" />
		</button>
		<button
			type="button"
			aria-label={m.geoZoomOut()}
			title={m.geoZoomOut()}
			onclick={() => zoom(-1)}
		>
			<IconMinus aria-hidden="true" />
		</button>
	</div>
	<div id="geo-bases" popover="auto"><BasePicker /></div>
</div>

<style>
	.buttons {
		display: grid;
		justify-items: end;
		gap: 0.5rem;
	}
	.pile {
		display: grid;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 0.95rem;
		background: var(--card);
		box-shadow: 0 8px 24px rgb(3 12 26 / 0.28);
	}
	button {
		display: grid;
		width: 2.625rem;
		height: 2.625rem;
		place-items: center;
		color: var(--ink);
		font-size: 1.1rem;
		transition: background-color 150ms;
	}
	.pile button + button {
		border-top: 1px solid var(--line);
	}
	.round {
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		box-shadow: 0 8px 24px rgb(3 12 26 / 0.28);
	}
	button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -3px;
	}
	button[aria-pressed='true'] {
		background: var(--accent);
		color: var(--accent-ink);
	}
	@media (hover: hover) {
		button:not([aria-pressed='true']):hover {
			background: var(--accent-soft);
		}
	}
	/* Two fingers zoom faster than any button. */
	@media (pointer: coarse) and (max-width: 63.99rem) {
		.zoom {
			display: none;
		}
	}
	[popover] {
		width: min(23rem, calc(100vw - 1.5rem));
		padding: 0.7rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		color: var(--ink);
		box-shadow: 0 18px 44px rgb(3 12 26 / 0.4);
	}
	@supports (position-area: left) {
		[popover] {
			position-area: left span-bottom;
			position-try-fallbacks: left span-top;
			margin: 0 0.5rem 0 0;
		}
	}
</style>
