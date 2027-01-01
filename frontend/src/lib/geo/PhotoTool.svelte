<script lang="ts">
	/** Matches a photo with the map: the same number on the same thing, and a picture as proof. */
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';
	import {
		DEFAULT_CHART_WATERMARK,
		normalizeChartWatermark,
		watermarkAspect,
		watermarkSrc
	} from '#lib/brandWatermark.js';
	import { fileName, loadImage, saveFile } from '#lib/saveFile.js';
	import IconBeside from '~icons/lucide/panel-left-open';
	import IconDownload from '~icons/lucide/download';
	import IconPin from '~icons/lucide/map-pin';
	import IconTarget from '~icons/lucide/crosshair';
	import IconX from '~icons/lucide/x';
	import { newItem } from './board.js';
	import { formatPoint } from './coords.js';
	import { maps } from './maps.svelte.js';
	import { middleOf, type LngLat } from './measure.js';
	import { pairColour, photo } from './photo.svelte.js';
	import PhotoPick from './PhotoPick.svelte';
	import { toProof } from './proof.js';
	import { inkOn } from './scene.js';
	import { stage } from './stage.svelte.js';

	const beside = $derived(stage.beside?.kind === 'photo');
	/** The photo opens next to the map as soon as it is there. */
	$effect(() => {
		if (photo.image) stage.beside = { kind: 'photo' };
	});
	/** The places found so far carry the same numbers on the map. */
	$effect(() => {
		stage.hints = photo.pairs.flatMap(({ id, at }) =>
			at
				? [{ id: String(id), at, name: m.geoPairName({ number: id }), colour: pairColour(id) }]
				: []
		);
		return () => (stage.hints = []);
	});
	// Leaving the tool in the middle of a pair must not leave the map waiting for a tap.
	$effect(() => () => {
		if (stage.asking?.by === 'photo') stage.asking = null;
	});

	const placed = $derived(
		photo.pairs.flatMap((pair) =>
			pair.at ? [{ ...pair, at: pair.at, colour: pairColour(pair.id) }] : []
		)
	);
	const middle = $derived(placed.length ? middleOf(placed.map(({ at }) => at)) : null);
	const facts = $derived(photo.facts);
	let busy = $state(false);

	function keep(at: LngLat) {
		stage.add(newItem('point', [at], { ...stage.look, symbol: 'camera', name: m.geoPhotoPlace() }));
	}
	async function proof() {
		if (busy || !photo.image || !placed.length || !middle) return;
		busy = true;
		try {
			const style = stage.style(localeState.value, true);
			if (!style) throw new Error('The map is still loading');
			const brand = page.data?.watermark
				? normalizeChartWatermark(page.data.watermark)
				: DEFAULT_CHART_WATERMARK;
			const src = watermarkSrc(brand.asset, 'tight');
			const image = src ? await loadImage(src) : null;
			const { title } = maps.doc;
			const blob = await toProof({
				image: photo.image,
				pairs: placed,
				style,
				bearing: stage.camera.bearing,
				title,
				line: formatPoint(middle[1], middle[0], stage.format),
				credit: stage.credit,
				brand: image && {
					image,
					aspect: watermarkAspect(brand.asset, 'tight'),
					opacity: brand.opacity
				}
			});
			saveFile(blob, fileName(title || photo.name.replace(/\.\w+$/, ''), 'png', 'proof'));
			toasts.show(m.chSaved());
		} catch {
			toasts.show(m.chExportFailed(), { tone: 'error' });
		} finally {
			busy = false;
		}
	}
	const taken = $derived.by(() => {
		if (!facts?.time) return '';
		const [day, time] = facts.time.split('T');
		const date = new Date(`${day}T12:00:00Z`).toLocaleDateString(localeState.value, {
			dateStyle: 'medium'
		});
		return `${date}, ${time.slice(0, 5)}${time.slice(8)}`;
	});
</script>

<PhotoPick />
{#if photo.image}
	{#if facts?.at || taken}
		<dl class="grid gap-[0.2rem] text-[0.84rem]">
			{#if taken}<div class="flex min-h-10 items-center justify-between gap-[0.7rem]">
					<dt class="text-muted">{m.geoPhotoTaken()}</dt>
					<dd class="tabular-nums">{taken}</dd>
				</div>{/if}
			{#if facts?.at}
				{const at = $derived(facts.at)}
				<div class="flex min-h-10 items-center justify-between gap-[0.7rem]">
					<dt class="text-muted">{m.geoPhotoWhere()}</dt>
					<dd class="tabular-nums">
						<button type="button" class="ghost" onclick={() => stage.goTo(at, 17)}>
							<IconPin aria-hidden="true" />{formatPoint(at.lat, at.lng, stage.format)}
						</button>
					</dd>
				</div>
			{/if}
		</dl>
		<p class="quiet">{m.geoPhotoFactsHint()}</p>
	{/if}
	{#if !beside}
		<button type="button" class="ghost" onclick={() => (stage.beside = { kind: 'photo' })}>
			<IconBeside aria-hidden="true" />{m.geoPhotoShow()}
		</button>
	{/if}
	{#if photo.pairs.length}
		<ol class="grid gap-[0.15rem]">
			{#each photo.pairs as { id, at } (id)}
				<li class="flex items-center text-[0.86rem] tabular-nums">
					<b
						class="grid size-[1.6rem] flex-none place-items-center rounded-full border-2 border-white text-[0.8rem] shadow-[0_0_0_1px_var(--line)]"
						style:background={pairColour(id)}
						style:color={inkOn(pairColour(id))}>{id}</b
					>
					<span class={['ml-[0.7rem] flex-1', !at && 'quiet']}>
						{at ? formatPoint(at[1], at[0], stage.format) : m.geoPairOpen()}
					</span>
					<button
						type="button"
						class="grid size-[2.6rem] place-items-center rounded-[0.7rem] text-muted transition-[background-color] duration-150 ease-[ease] hover:bg-accent-soft hover:text-strong aria-pressed:bg-accent-soft aria-pressed:text-strong focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]"
						aria-label={m.geoPairAgain({ number: id })}
						title={m.geoPairAgain({ number: id })}
						aria-pressed={photo.waiting === id}
						onclick={() => photo.ask(id)}
					>
						<IconTarget aria-hidden="true" />
					</button>
					<button
						type="button"
						class="grid size-[2.6rem] place-items-center rounded-[0.7rem] text-muted transition-[background-color] duration-150 ease-[ease] hover:bg-accent-soft hover:text-strong aria-pressed:bg-accent-soft aria-pressed:text-strong focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]"
						aria-label={m.geoPairRemove({ number: id })}
						title={m.geoPairRemove({ number: id })}
						onclick={() => photo.remove(id)}
					>
						<IconX aria-hidden="true" />
					</button>
				</li>
			{/each}
		</ol>
	{:else}
		<p class="quiet">{m.geoPhotoHow()}</p>
	{/if}
	{#if placed.length && middle}
		<div class="files flex flex-wrap gap-[0.45rem]">
			<button type="button" class="ghost main" aria-disabled={busy} onclick={proof}>
				{#if busy}<span class="loading loading-spinner loading-sm" aria-hidden="true"></span>
				{:else}<IconDownload aria-hidden="true" />{/if}
				{m.geoProof()}
			</button>
			<button type="button" class="ghost" onclick={() => keep(middle)}>
				<IconPin aria-hidden="true" />{m.geoMark()}
			</button>
		</div>
		<p class="quiet">{m.geoProofHint()}</p>
	{/if}
{/if}
