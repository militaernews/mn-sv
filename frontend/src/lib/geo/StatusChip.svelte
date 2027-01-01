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

<div
	class="chip flex w-max max-w-[calc(100cqw_-_5.2rem)] flex-wrap items-center rounded-[0.8rem] bg-[rgb(8_20_40/0.86)] text-[0.78rem] text-white tabular-nums"
>
	<button
		type="button"
		class="format inline-flex min-h-9 items-center gap-[0.45rem] rounded-[0.8rem] px-[0.65rem] font-bold text-[#9fc4ee] transition-[background-color] duration-150 ease-[ease] hover:bg-[rgb(255_255_255/0.14)] focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-[-2px]"
		title={m.geoFormat()}
		aria-label={m.geoFormat()}
		onclick={next}
	>
		{NAMES[stage.format]}
	</button>
	<button
		type="button"
		class="point inline-flex min-h-9 min-w-[9.5rem] items-center gap-[0.45rem] rounded-[0.8rem] px-[0.65rem] transition-[background-color] duration-150 ease-[ease] hover:bg-[rgb(255_255_255/0.14)] focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-[-2px]"
		title={m.geoCopyMiddle()}
		onclick={copy}
	>
		{text}<IconCopy class="ml-auto opacity-60" aria-hidden="true" />
		<span class="sr-only">{m.geoCopyMiddle()}</span>
	</button>
	{#if stage.camera.pitch < 1}
		<span
			class="scale box-content mt-[0.3rem] mr-[0.75rem] mb-[0.45rem] ml-[0.65rem] border-x-[1.5px] border-b-[1.5px] border-t-0 border-solid border-white text-center text-[0.7rem] leading-[1.2] whitespace-nowrap"
			style:width="{metres / perPixel}px">{formatDistance(metres, localeState.value)}</span
		>
	{/if}
</div>
