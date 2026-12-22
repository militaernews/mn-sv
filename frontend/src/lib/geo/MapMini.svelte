<script lang="ts">
	/** A saved map as a small picture: its items over the outlines of the countries. */
	import { localeState } from '#lib/locale.svelte.js';
	import { boardBounds, type Board } from './board.js';
	import MarkShapes from './MarkShapes.svelte';
	import type { LngLat } from './measure.js';
	import type { Outlines } from './picture.js';
	import { drawItems, polyline, type Dot } from './scene.js';
	import { ICONS } from './symbols.js';

	let { board, world }: { board: Board; world: Outlines | null } = $props();
	const W = 200;
	const H = 112;

	const flat = (lat: number) =>
		(Math.log(Math.tan(Math.PI / 4 + (Math.max(-84, Math.min(84, lat)) * Math.PI) / 360)) * 180) /
		Math.PI;
	const frame = $derived.by(() => {
		const [west, south, east, north] = boardBounds(board.items) ?? [22, 44, 41, 53];
		const [low, high] = [flat(south), flat(north)];
		// A single point still needs some country around it.
		const scale = Math.min(
			(W - 44) / Math.max(1.5, east - west),
			(H - 40) / Math.max(1, high - low)
		);
		return { x: (west + east) / 2, y: (low + high) / 2, scale };
	});
	const project = ([lng, lat]: LngLat): Dot => [
		W / 2 + (lng - frame.x) * frame.scale,
		H / 2 - (flat(lat) - frame.y) * frame.scale
	];
	const land = $derived(
		(world ?? [])
			.flatMap(({ rings }) => rings)
			.map((ring) => ring.map(project))
			.filter(
				(dots) =>
					Math.min(...dots.map(([x]) => x)) < W &&
					Math.max(...dots.map(([x]) => x)) > 0 &&
					Math.min(...dots.map(([, y]) => y)) < H &&
					Math.max(...dots.map(([, y]) => y)) > 0
			)
			.map((dots) => polyline(dots, true))
			.join('')
	);
	const marks = $derived(
		drawItems(
			board.items.slice(0, 60).map((item) => ({ ...item, name: '', note: '', size: false })),
			{ project, icons: ICONS, locale: localeState.value, k: 0.55 }
		).flatMap((entry) => entry.marks)
	);
</script>

<svg viewBox="0 0 {W} {H}" aria-hidden="true">
	<path d={land} fill="#17304f" stroke="#33547d" stroke-width="0.8" />
	<MarkShapes {marks} />
</svg>

<style>
	svg {
		width: 100%;
		height: 100%;
		background: #081223;
	}
</style>
