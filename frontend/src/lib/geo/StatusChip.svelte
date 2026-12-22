<script lang="ts">
	/** Coordinates below the pointer, or of the middle where there is none, and the scale. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { copyText } from '#lib/toast.svelte.js';
	import IconCopy from '~icons/lucide/copy';
	import { COORD_FORMATS, formatPoint } from './coords.js';
	import { formatDistance, metresPerPixel, roundBelow } from './measure.js';
	import { stage } from './stage.svelte.js';

	const NAMES = { decimal: '0.0°', dms: '0°0′', mgrs: 'MGRS' };
	const point = $derived(
		stage.pointer ? { lng: stage.pointer[0], lat: stage.pointer[1] } : stage.centre
	);
	/** As many digits as the map shows at this zoom. */
	const places = $derived(Math.max(2, Math.min(5, Math.round(stage.camera.zoom / 3))));
	const text = $derived(formatPoint(point.lat, point.lng, stage.format, places));

	const perPixel = $derived(metresPerPixel(stage.camera.lat, stage.camera.zoom));
	const metres = $derived(roundBelow(perPixel * 96));

	function next() {
		stage.format = COORD_FORMATS[(COORD_FORMATS.indexOf(stage.format) + 1) % COORD_FORMATS.length];
	}
	function copy() {
		// The pointer is on this button now, so the middle of the map is meant.
		const { lat, lng } = stage.centre;
		const exact = formatPoint(lat, lng, stage.format);
		copyText(exact, m.geoCopied({ text: exact }), m.toastCopyFailed());
	}
</script>

<div class="chip">
	<button
		type="button"
		class="format"
		title={m.geoFormat()}
		aria-label={m.geoFormat()}
		onclick={next}
	>
		{NAMES[stage.format]}
	</button>
	<button type="button" class="point" title={m.geoCopyMiddle()} onclick={copy}>
		{text}<IconCopy aria-hidden="true" />
		<span class="sr-only">{m.geoCopyMiddle()}</span>
	</button>
	{#if stage.camera.pitch < 1}
		<span class="scale" style:width="{metres / perPixel}px"
			>{formatDistance(metres, localeState.value)}</span
		>
	{/if}
</div>

<style>
	.chip {
		display: flex;
		width: max-content;
		/* Beside the buttons of the map; on narrow phones the scale takes a second line. */
		max-width: calc(100cqw - 5.2rem);
		flex-wrap: wrap;
		align-items: center;
		border-radius: 0.8rem;
		background: rgb(8 20 40 / 0.86);
		color: #ffffff;
		font-size: 0.78rem;
		font-variant-numeric: tabular-nums;
	}
	button {
		display: inline-flex;
		min-height: 2.25rem;
		align-items: center;
		gap: 0.45rem;
		padding-inline: 0.65rem;
		border-radius: 0.8rem;
		transition: background-color 150ms;
	}
	button:hover {
		background: rgb(255 255 255 / 0.14);
	}
	button:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: -2px;
	}
	.format {
		color: #9fc4ee;
		font-weight: 700;
	}
	.point {
		min-width: 9.5rem;
	}
	.point :global(svg) {
		margin-left: auto;
		opacity: 0.6;
	}
	.scale {
		box-sizing: content-box;
		margin: 0.3rem 0.75rem 0.45rem 0.65rem;
		border: solid #ffffff;
		border-width: 0 1.5px 1.5px;
		font-size: 0.7rem;
		line-height: 1.2;
		text-align: center;
		white-space: nowrap;
	}
</style>
