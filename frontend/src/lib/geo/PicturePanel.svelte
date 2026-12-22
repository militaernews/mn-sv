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
	<div class="shapes" role="group" aria-label={m.geoShape()}>
		{#each FORMAT_IDS as id (id)}
			<button
				type="button"
				aria-pressed={stage.picture === id}
				onclick={() => (stage.picture = id)}
			>
				<span class="shape"><i style:aspect-ratio={FORMATS[id].ratio}></i></span>
				{NAMES[id]()}
			</button>
		{/each}
	</div>
	<div class="fit">
		<p class="quiet">{m.geoPictureHint()}</p>
		{#if doc.items.length}
			<button type="button" class="ghost" onclick={() => stage.show()}>
				<IconFit aria-hidden="true" />{m.geoShowAll()}
			</button>
		{/if}
	</div>
</section>

<section>
	<label>
		<span>{m.geoTitle()}</span>
		<input
			class="input w-full"
			maxlength="120"
			value={doc.title}
			placeholder={m.geoTitleHint()}
			oninput={(event) => maps.change({ title: event.currentTarget.value }, 'title')}
		/>
	</label>
	<label>
		<span>{m.geoSubtitle()}</span>
		<span class="with-button">
			<input
				class="input w-full"
				maxlength="160"
				value={doc.subtitle}
				placeholder={m.geoSubtitleHint()}
				oninput={(event) => maps.change({ subtitle: event.currentTarget.value }, 'subtitle')}
			/>
			{#if !doc.subtitle}
				<button type="button" onclick={() => maps.change({ subtitle: today() })}
					>{m.geoToday()}</button
				>
			{/if}
		</span>
	</label>
</section>

<section>
	<h3>{m.geoLegend()}</h3>
	{#if rows.length}
		<p class="quiet">{m.geoLegendHint()}</p>
		<ul>
			{#each rows as row (row.look)}
				<li>
					<svg width="30" height="30" aria-hidden="true">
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
	<label class="switch">
		<input
			type="checkbox"
			class="toggle toggle-sm"
			checked={doc.overview}
			onchange={(event) => maps.change({ overview: event.currentTarget.checked })}
		/>
		{m.geoOverview()}
	</label>
</section>

<div class="files">
	<button
		type="button"
		class="main"
		aria-disabled={!!busy || !frame}
		onclick={() => run('picture', () => frame?.save())}
	>
		{#if busy === 'picture'}<span class="loading loading-spinner loading-sm" aria-hidden="true"
			></span>
		{:else}<IconDownload aria-hidden="true" />{/if}
		{busy === 'picture' ? m.geoExporting() : m.geoExport()}
	</button>
	<div class="more">
		{#if canCopy}
			<button type="button" aria-disabled={!!busy} onclick={() => run('copy', () => frame?.copy())}>
				{#if busy === 'copy'}<span class="loading loading-spinner loading-xs" aria-hidden="true"
					></span>
				{:else}<IconCopy aria-hidden="true" />{/if}
				{m.geoCopyPicture()}
			</button>
		{/if}
		{#if canFilm}
			<button
				type="button"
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
				aria-disabled={!!busy}
				onclick={() => run('share', () => frame?.share())}
			>
				<IconShare aria-hidden="true" />{m.chShare()}
			</button>
		{/if}
	</div>
</div>

<style>
	.shapes {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.4rem;
	}
	.shapes button {
		display: grid;
		justify-items: center;
		gap: 0.35rem;
		padding: 0.55rem 0.2rem 0.45rem;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		color: var(--ink);
		font-size: 0.75rem;
		transition:
			background-color 150ms,
			border-color 150ms;
	}
	.shapes button[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--strong);
		font-weight: 700;
	}
	.shape {
		display: grid;
		width: 2.4rem;
		height: 2rem;
		place-items: center;
	}
	.shape i {
		max-width: 100%;
		height: 1.7rem;
		border: 2px solid currentcolor;
		border-radius: 3px;
	}
	.shapes button:first-child i {
		width: 2.3rem;
		height: auto;
	}
	.fit {
		display: grid;
		justify-items: start;
		gap: 0.6rem;
		margin-top: 0.6rem;
	}
	label {
		display: grid;
		gap: 0.3rem;
		font-size: 0.82rem;
		font-weight: 700;
	}
	label + label {
		margin-top: 0.7rem;
	}
	.with-button {
		position: relative;
	}
	.with-button button {
		position: absolute;
		inset: 3px 3px 3px auto;
		padding-inline: 0.7rem;
		border-radius: 0.5rem;
		background: var(--accent-soft);
		color: var(--strong);
		font-size: 0.78rem;
		font-weight: 700;
	}
	ul {
		display: grid;
		gap: 0.4rem;
		margin-top: 0.5rem;
	}
	li {
		display: grid;
		grid-template-columns: 30px 1fr;
		align-items: center;
		gap: 0.5rem;
	}
	li svg {
		border-radius: 0.5rem;
		background: #1b2f4d;
	}
	.switch {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.6rem;
		margin-top: 0.4rem;
		cursor: pointer;
	}
	.files {
		display: grid;
		gap: 0.5rem;
	}
	.files button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		padding-inline: 0.8rem;
		border-radius: 0.8rem;
		background: var(--accent-soft);
		color: var(--strong);
		font-size: 0.84rem;
		font-weight: 700;
		transition:
			background-color 150ms,
			transform 150ms;
	}
	.files button:active {
		transform: scale(0.98);
	}
	.files .main {
		min-height: 3rem;
		background: var(--accent);
		color: var(--accent-ink);
		font-size: 0.95rem;
	}
	.files [aria-disabled='true'] {
		opacity: 0.7;
		cursor: default;
	}
	.more {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.more button {
		flex: 1 1 8rem;
	}
</style>
