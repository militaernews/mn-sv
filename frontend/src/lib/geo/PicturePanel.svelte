<script lang="ts">
	/** Turns the map into a finished picture: shape, title, legend and the files. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';
	import { videoType } from '#lib/saveFile.js';
	import IconCopy from '~icons/lucide/copy';
	import IconDownload from '~icons/lucide/download';
	import IconFilm from '~icons/lucide/film';
	import IconFit from '~icons/lucide/maximize';
	import IconShare from '~icons/lucide/share-2';
	import MarkShapes from './MarkShapes.svelte';
	import { maps } from './maps.svelte.js';
	import type PictureFrame from './PictureFrame.svelte';
	import { FORMATS, FORMAT_IDS, legendRows, legendSample, type FormatId } from './picture.js';
	import { stage } from './stage.svelte.js';
	import { ICONS } from './symbols.js';

	let { frame }: { frame: PictureFrame | undefined } = $props();

	const NAMES: Record<FormatId, () => string> = {
		wide: m.geoFormatWide,
		square: m.geoFormatSquare,
		portrait: m.geoFormatPortrait,
		story: m.geoFormatStory
	};
	const { doc } = $derived(maps);
	const rows = $derived(legendRows(doc));

	let busy = $state<'' | 'picture' | 'copy' | 'share' | 'video'>('');
	let progress = $state(0);
	let canShare = $state(false);
	let canCopy = $state(false);
	let canFilm = $state(false);
	$effect(() => {
		const probe = new File([''], 'map.png', { type: 'image/png' });
		canShare = navigator.canShare?.({ files: [probe] }) ?? false;
		canCopy = typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;
		canFilm = videoType() !== null;
	});

	async function run(kind: typeof busy, work: () => Promise<unknown> | undefined) {
		if (busy || !frame) return;
		busy = kind;
		progress = 0;
		try {
			await work();
			if (kind === 'copy') toasts.show(m.chPictureCopied());
		} catch (error) {
			// Closing the share sheet is not a failure.
			if ((error as DOMException)?.name !== 'AbortError')
				toasts.show(kind === 'copy' ? m.chCopyFailed() : m.chExportFailed(), { tone: 'error' });
		} finally {
			busy = '';
		}
	}
	const today = () =>
		new Date().toLocaleDateString(localeState.value, {
			day: 'numeric',
			month: 'long',
			year: 'numeric'
		});
</script>

<section>
	<h3>{m.geoShape()}</h3>
	<div class="shapes grid grid-cols-4 gap-[0.4rem]" role="group" aria-label={m.geoShape()}>
		{#each FORMAT_IDS as id, index (id)}
			<button
				type="button"
				class="grid justify-items-center gap-[0.35rem] rounded-[0.8rem] border border-line px-[0.2rem] pt-[0.55rem] pb-[0.45rem] text-xs text-ink transition-[background-color,border-color] duration-150 ease-[ease] aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:font-bold aria-pressed:text-strong"
				aria-pressed={stage.picture === id}
				onclick={() => (stage.picture = id)}
			>
				<span class="shape grid h-8 w-[2.4rem] place-items-center">
					<i
						class={[
							'max-w-full rounded-[3px] border-2 border-current',
							index === 0 ? 'h-auto w-[2.3rem]' : 'h-[1.7rem]'
						]}
						style:aspect-ratio={FORMATS[id].ratio}
					></i>
				</span>
				{NAMES[id]()}
			</button>
		{/each}
	</div>
	<div class="fit mt-[0.6rem] grid justify-items-start gap-[0.6rem]">
		<p class="quiet">{m.geoPictureHint()}</p>
		{#if doc.items.length}
			<button type="button" class="ghost" onclick={() => stage.show()}>
				<IconFit aria-hidden="true" />{m.geoShowAll()}
			</button>
		{/if}
	</div>
</section>

<section>
	<label class="grid gap-[0.3rem] text-[0.82rem] font-bold">
		<span>{m.geoTitle()}</span>
		<input
			class="input w-full"
			maxlength="120"
			value={doc.title}
			placeholder={m.geoTitleHint()}
			oninput={(event) => maps.change({ title: event.currentTarget.value }, 'title')}
		/>
	</label>
	<label class="mt-[0.7rem] grid gap-[0.3rem] text-[0.82rem] font-bold">
		<span>{m.geoSubtitle()}</span>
		<span class="with-button relative">
			<input
				class="input w-full"
				maxlength="160"
				value={doc.subtitle}
				placeholder={m.geoSubtitleHint()}
				oninput={(event) => maps.change({ subtitle: event.currentTarget.value }, 'subtitle')}
			/>
			{#if !doc.subtitle}
				<button
					type="button"
					class="absolute inset-y-[3px] right-[3px] left-auto rounded-[0.5rem] bg-accent-soft px-[0.7rem] text-[0.78rem] font-bold text-strong"
					onclick={() => maps.change({ subtitle: today() })}>{m.geoToday()}</button
				>
			{/if}
		</span>
	</label>
</section>

<section>
	<h3>{m.geoLegend()}</h3>
	{#if rows.length}
		<p class="quiet">{m.geoLegendHint()}</p>
		<ul class="mt-2 grid gap-[0.4rem]">
			{#each rows as row (row.look)}
				<li class="grid grid-cols-[30px_1fr] items-center gap-2">
					<svg class="rounded-[0.5rem] bg-[#1b2f4d]" width="30" height="30" aria-hidden="true">
						<MarkShapes marks={legendSample(row.item, [15, 15], 1.35, ICONS, localeState.value)} />
					</svg>
					<input
						class="input input-sm w-full"
						maxlength="80"
						value={row.text}
						aria-label={m.geoLegendFor({ name: row.item.name || row.look })}
						placeholder={m.geoLegendPlaceholder()}
						oninput={(event) =>
							maps.change(
								{ legend: { ...doc.legend, [row.look]: event.currentTarget.value } },
								`legend:${row.look}`
							)}
					/>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="quiet">{m.geoLegendEmpty()}</p>
	{/if}
	<label
		class="switch mt-[0.4rem] flex min-h-11 cursor-pointer items-center gap-[0.6rem] text-[0.82rem] font-bold"
	>
		<input
			type="checkbox"
			class="toggle toggle-sm"
			checked={doc.overview}
			onchange={(event) => maps.change({ overview: event.currentTarget.checked })}
		/>
		{m.geoOverview()}
	</label>
</section>

<div class="files grid gap-2">
	<button
		type="button"
		class="main inline-flex min-h-12 items-center justify-center gap-2 rounded-[0.8rem] bg-accent px-[0.8rem] text-[0.95rem] font-bold text-accent-ink transition-[background-color,scale] duration-150 ease-[ease] active:scale-[0.98] aria-disabled:cursor-default aria-disabled:opacity-70"
		aria-disabled={!!busy || !frame}
		onclick={() => run('picture', () => frame?.save())}
	>
		{#if busy === 'picture'}<span class="loading loading-spinner loading-sm" aria-hidden="true"
			></span>
		{:else}<IconDownload aria-hidden="true" />{/if}
		{busy === 'picture' ? m.geoExporting() : m.geoExport()}
	</button>
	<div class="more flex flex-wrap gap-2">
		{#if canCopy}
			<button
				type="button"
				class="inline-flex min-h-11 flex-[1_1_8rem] items-center justify-center gap-2 rounded-[0.8rem] bg-accent-soft px-[0.8rem] text-[0.84rem] font-bold text-strong transition-[background-color,scale] duration-150 ease-[ease] active:scale-[0.98] aria-disabled:cursor-default aria-disabled:opacity-70"
				aria-disabled={!!busy}
				onclick={() => run('copy', () => frame?.copy())}
			>
				{#if busy === 'copy'}<span class="loading loading-spinner loading-xs" aria-hidden="true"
					></span>
				{:else}<IconCopy aria-hidden="true" />{/if}
				{m.geoCopyPicture()}
			</button>
		{/if}
		{#if canFilm}
			<button
				type="button"
				class="inline-flex min-h-11 flex-[1_1_8rem] items-center justify-center gap-2 rounded-[0.8rem] bg-accent-soft px-[0.8rem] text-[0.84rem] font-bold text-strong transition-[background-color,scale] duration-150 ease-[ease] active:scale-[0.98] aria-disabled:cursor-default aria-disabled:opacity-70"
				aria-disabled={!!busy}
				title={m.geoFlightHint()}
				onclick={() => run('video', () => frame?.film((share) => (progress = share)))}
			>
				{#if busy === 'video'}
					<span class="tabular-nums">{Math.round(progress * 100)} %</span>
				{:else}<IconFilm aria-hidden="true" />{/if}
				{m.geoFlight()}
			</button>
		{/if}
		{#if canShare}
			<button
				type="button"
				class="inline-flex min-h-11 flex-[1_1_8rem] items-center justify-center gap-2 rounded-[0.8rem] bg-accent-soft px-[0.8rem] text-[0.84rem] font-bold text-strong transition-[background-color,scale] duration-150 ease-[ease] active:scale-[0.98] aria-disabled:cursor-default aria-disabled:opacity-70"
				aria-disabled={!!busy}
				onclick={() => run('share', () => frame?.share())}
			>
				<IconShare aria-hidden="true" />{m.chShare()}
			</button>
		{/if}
	</div>
</div>
