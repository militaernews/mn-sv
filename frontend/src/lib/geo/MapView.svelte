<script lang="ts">
	/** The live map: starts MapLibre, follows its camera and turns taps into places. */
	import { onMount, untrack } from 'svelte';
	import type { MapMouseEvent, Map as MapLibre } from 'maplibre-gl';
	import { loadMaplibre } from '#lib/maplibre.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import IconMapPlus from '~icons/lucide/map-pin-plus';
	import IconX from '~icons/lucide/x';
	import IconExternal from '~icons/lucide/external-link';
	import { newItem } from './board.js';
	import Drawing from './Drawing.svelte';
	import { live } from './live.svelte.js';
	import type { LngLat } from './measure.js';
	import { giveSigns } from './planeIcon.js';
	import { stage } from './stage.svelte.js';

	let holder = $state<HTMLDivElement>();
	let { onready }: { onready?: () => void } = $props();

	const lang = $derived(localeState.value);
	const style = $derived(stage.style(lang));

	$effect(() => {
		const { base } = stage;
		stage.loadBase(base).catch(() => {
			// Without the published style there is still the picture map.
			if (base !== 'topo') stage.base = 'topo';
		});
	});

	/** Style changes are applied to the running map; it works out the difference itself. */
	$effect(() => {
		const next = style;
		const map = untrack(() => stage.map);
		if (next && map) map.setStyle(next, { diff: true });
	});

	$effect(() => {
		const { map } = stage;
		if (!map) return;
		const drawing = stage.tool !== 'select' || stage.asking;
		map.getCanvas().style.cursor = drawing ? 'crosshair' : '';
		if (drawing) {
			map.doubleClickZoom.disable();
			return;
		}
		// The double click that ended a line is still to come, and it must not zoom.
		const timer = setTimeout(() => map.doubleClickZoom.enable(), 500);
		return () => clearTimeout(timer);
	});

	$effect(() => {
		stage.map?.setMaxPitch(stage.extras.three ? 78 : 0);
	});

	function follow(map: MapLibre) {
		const { lng, lat } = map.getCenter();
		stage.camera = {
			lat,
			lng,
			zoom: map.getZoom(),
			bearing: map.getBearing(),
			pitch: map.getPitch()
		};
	}

	const at = (event: MapMouseEvent): LngLat => [event.lngLat.lng, event.lngLat.lat];

	/** Two taps on nearly the same spot end a line; so does its first corner for an area. */
	function closes(event: MapMouseEvent): boolean {
		const { draft, tool } = stage;
		const ends = [draft.at(-1), tool === 'area' && draft.length > 2 ? draft[0] : undefined];
		return ends.some((place) => {
			const dot = place && stage.project(place);
			return dot && Math.hypot(dot[0] - event.point.x, dot[1] - event.point.y) < 10;
		});
	}

	function tap(event: MapMouseEvent) {
		if (stage.asking) return stage.asking.answer(at(event));
		if (stage.tool !== 'select') {
			if (stage.draft.length && closes(event)) stage.finish();
			else stage.place(at(event));
			return;
		}
		const found = live.at(event.target, event.point);
		stage.info = found;
		if (!found) stage.selected = '';
	}

	onMount(() => {
		let map: MapLibre | undefined;
		let gone = false;
		const watch = new ResizeObserver(() => {
			if (!holder) return;
			stage.size = { w: holder.clientWidth, h: holder.clientHeight };
		});
		watch.observe(holder!);
		(async () => {
			const [lib] = await Promise.all([
				loadMaplibre(),
				import('maplibre-gl/dist/maplibre-gl.css'),
				stage.loadBase(stage.base).catch(() => (stage.base = 'topo'))
			]);
			if (gone || !holder) return;
			stage.size = { w: holder.clientWidth, h: holder.clientHeight };
			try {
				map = new lib.Map({
					container: holder,
					style: stage.style(lang) ?? undefined,
					bounds: stage.start,
					fitBoundsOptions: { padding: stage.padding() },
					minZoom: 1,
					maxZoom: 20,
					attributionControl: false,
					renderWorldCopies: false,
					locale: { 'Map.Title': m.geoMap() }
				});
			} catch {
				stage.failed = true;
				return;
			}
			giveSigns(map);
			// Without its helper script the map would stay empty without a word.
			map.on('error', ({ error }) => {
				if (/worker/i.test(error?.message)) stage.failed = true;
				else console.error(error);
			});
			map.on('move', () => follow(map!));
			// With relief the ground moves below the drawing while its tiles arrive.
			map.on('render', () => stage.extras.three && map!.areTilesLoaded() && follow(map!));
			map.on('click', tap);
			map.on('mousemove', (event) => {
				stage.pointer = at(event);
			});
			map.on('mouseout', () => (stage.pointer = null));
			stage.map = map;
			follow(map);
			onready?.();
		})().catch(() => (stage.failed = true));
		return () => {
			gone = true;
			watch.disconnect();
			if (map) stage.remember();
			stage.map = null;
			map?.remove();
		};
	});

	const info = $derived(stage.info);
	const spot = $derived(info && stage.map ? stage.project(info.at) : null);

	function mark() {
		if (!info) return;
		const look = { ...stage.look, ...(info.symbol && { symbol: info.symbol }) };
		stage.info = null;
		stage.add(newItem('point', [info.at], { ...look, name: info.title }));
	}
</script>

<div class="map absolute inset-0 bg-[#101f36]" bind:this={holder} data-pinch-zoom></div>
<Drawing />

{#if info && spot}
	<div
		class={[
			'info',
			'absolute z-5 grid w-max max-w-[250px] gap-[0.15rem] rounded-[0.8rem] bg-card px-[0.85rem] py-[0.7rem] text-[0.82rem] text-ink shadow-[0_12px_32px_rgb(3_12_26/0.45)]',
			spot[1] < 190
				? 'under [transform:translate(-50%,20px)]'
				: '[transform:translate(-50%,calc(-100%-20px))]'
		]}
		role="status"
		style:left="{Math.max(130, Math.min(stage.size.w - 130, spot[0]))}px"
		style:top="{spot[1]}px"
	>
		<button
			type="button"
			class="shut absolute top-[0.15rem] right-[0.15rem] grid size-[2.4rem] place-items-center text-muted"
			aria-label={m.uiClose()}
			onclick={() => (stage.info = null)}
		>
			<IconX aria-hidden="true" />
		</button>
		<strong class="pr-[1.6rem] text-[0.92rem]">{info.title}</strong>
		{#each info.lines as line (line)}<span class="text-muted">{line}</span>{/each}
		<div class="actions mt-[0.45rem] flex flex-wrap gap-[0.4rem]">
			<button
				type="button"
				class="inline-flex min-h-10 items-center gap-[0.35rem] rounded-[0.6rem] bg-accent-soft px-[0.75rem] font-bold text-strong transition-colors duration-150 hover:bg-page-2"
				onclick={mark}><IconMapPlus aria-hidden="true" />{m.geoMark()}</button
			>
			{#if info.href}
				<a
					class="inline-flex min-h-10 items-center gap-[0.35rem] rounded-[0.6rem] bg-accent-soft px-[0.75rem] font-bold text-strong transition-colors duration-150 hover:bg-page-2"
					href={info.href}
					target="_blank"
					rel="noopener"
				>
					<IconExternal aria-hidden="true" />{m.geoDetails()}
				</a>
			{/if}
		</div>
	</div>
{/if}
