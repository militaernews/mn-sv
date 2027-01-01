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
	const button =
		'grid size-[2.625rem] place-items-center text-[1.1rem] text-ink transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-3px]';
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

<div class="buttons grid justify-items-end gap-2">
	{#if Math.abs(camera.bearing) > 0.5}
		<button
			type="button"
			class={[
				button,
				'round rounded-full border border-line bg-card shadow-[0_8px_24px_rgb(3_12_26/0.28)] hover:bg-accent-soft'
			]}
			aria-label={m.geoNorth()}
			title={m.geoNorth()}
			onclick={() => map?.easeTo({ bearing: 0, duration: calm() ? 0 : 300 })}
		>
			<span style:transform="rotate({-camera.bearing - 45}deg)"
				><IconNorth aria-hidden="true" /></span
			>
		</button>
	{/if}
	<div
		class="pile grid overflow-hidden rounded-[0.95rem] border border-line bg-card shadow-[0_8px_24px_rgb(3_12_26/0.28)] [&>button+button]:border-t [&>button+button]:border-line"
	>
		<button
			type="button"
			class={[button, 'hover:bg-accent-soft']}
			popovertarget="geo-bases"
			aria-label={m.geoBase()}
			title={m.geoBase()}
		>
			<IconLayers aria-hidden="true" />
		</button>
		<button
			type="button"
			class={[
				button,
				'aria-pressed:bg-accent aria-pressed:text-accent-ink',
				!extras.three && 'hover:bg-accent-soft'
			]}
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
				class={[button, 'hover:bg-accent-soft']}
				aria-label={m.geoShowAll()}
				title={m.geoShowAll()}
				onclick={() => stage.show()}
			>
				<IconFit aria-hidden="true" />
			</button>
		{/if}
	</div>
	<div
		class="pile zoom grid overflow-hidden rounded-[0.95rem] border border-line bg-card shadow-[0_8px_24px_rgb(3_12_26/0.28)] [&>button+button]:border-t [&>button+button]:border-line [@media(pointer:coarse)_and_(max-width:63.99rem)]:hidden"
	>
		<button
			type="button"
			class={[button, 'hover:bg-accent-soft']}
			aria-label={m.geoZoomIn()}
			title={m.geoZoomIn()}
			onclick={() => zoom(1)}
		>
			<IconPlus aria-hidden="true" />
		</button>
		<button
			type="button"
			class={[button, 'hover:bg-accent-soft']}
			aria-label={m.geoZoomOut()}
			title={m.geoZoomOut()}
			onclick={() => zoom(-1)}
		>
			<IconMinus aria-hidden="true" />
		</button>
	</div>
	<div
		id="geo-bases"
		class="w-[min(23rem,calc(100vw-1.5rem))] rounded-[1rem] border border-line bg-card p-[0.7rem] text-ink shadow-[0_18px_44px_rgb(3_12_26/0.4)] supports-[position-area:left]:[position-area:left_span-bottom] supports-[position-area:left]:[position-try-fallbacks:left_span-top] supports-[position-area:left]:m-[0_0.5rem_0_0]"
		popover="auto"
	>
		<BasePicker />
	</div>
</div>
