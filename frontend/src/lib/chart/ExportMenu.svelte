<script lang="ts">
	/** Everything that takes the chart out of the page: files, clipboard, share sheet, link. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { copyText, toasts } from '#lib/toast.svelte.js';
	import type { NavIcon } from '#lib/sitePages.js';
	import IconAlt from '~icons/lucide/captions';
	import IconChevron from '~icons/lucide/chevron-down';
	import IconCopy from '~icons/lucide/copy';
	import IconDownload from '~icons/lucide/download';
	import IconFilm from '~icons/lucide/film';
	import IconLink from '~icons/lucide/link';
	import IconShare from '~icons/lucide/share-2';
	import IconVector from '~icons/lucide/spline';
	import { embedded, fileName, saveFile, videoType } from '#lib/saveFile.js';
	import { toPng, toVideo } from './export.js';
	import type { ChartDoc } from './model.js';
	import type { Scene } from './scene.js';
	import { encodeChart } from './share.js';
	import { sceneToSvg, type Watermark } from './svg.js';
	import { describe } from './wording.js';

	let {
		doc,
		scene,
		watermark,
		canSvgExport
	}: {
		doc: ChartDoc;
		scene: Scene;
		watermark: Watermark | null;
		canSvgExport: boolean;
	} = $props();

	let busy = $state<'' | 'picture' | 'video'>('');
	let progress = $state(0);
	let menu = $state<HTMLElement>();
	let canShare = $state(false);
	let canCopy = $state(false);
	let canFilm = $state(false);
	$effect(() => {
		const probe = new File([''], 'chart.png', { type: 'image/png' });
		canShare = navigator.canShare?.({ files: [probe] }) ?? false;
		canCopy = typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;
		canFilm = videoType() !== null;
	});

	const failed = () => toasts.show(m.chExportFailed(), { tone: 'error' });
	/** The picture never shows a highlight ring or a half-finished animation. */
	const png = () => toPng(scene, watermark);

	export async function savePicture() {
		if (busy || scene.empty) return;
		busy = 'picture';
		try {
			saveFile(await png(), fileName(doc.title, 'png', 'chart'));
			toasts.show(m.chSaved());
		} catch {
			failed();
		} finally {
			busy = '';
		}
	}

	export async function copyPicture() {
		if (scene.empty) return;
		try {
			// Safari only allows this when the promise is handed over inside the click.
			await navigator.clipboard.write([new ClipboardItem({ 'image/png': png() })]);
			toasts.show(m.chPictureCopied());
		} catch {
			toasts.show(m.chCopyFailed(), { tone: 'error' });
		}
	}

	async function share() {
		try {
			const file = new File([await png()], fileName(doc.title, 'png', 'chart'), {
				type: 'image/png'
			});
			await navigator.share({ files: [file], title: doc.title || undefined });
		} catch (error) {
			// Closing the share sheet is not a failure.
			if ((error as DOMException)?.name !== 'AbortError') failed();
		}
	}

	async function film() {
		if (busy) return;
		busy = 'video';
		progress = 0;
		try {
			const video = await toVideo(scene, watermark, (share) => (progress = share));
			saveFile(video, fileName(doc.title, video.type.includes('mp4') ? 'mp4' : 'webm', 'chart'));
			toasts.show(m.chVideoSaved());
		} catch {
			failed();
		} finally {
			busy = '';
		}
	}

	async function vector() {
		try {
			const mark = watermark && { ...watermark, src: await embedded(watermark.src) };
			const file = new Blob([sceneToSvg(scene, doc.title, mark)], { type: 'image/svg+xml' });
			saveFile(file, fileName(doc.title, 'svg', 'chart'));
			toasts.show(m.chSaved());
		} catch {
			failed();
		}
	}

	async function link() {
		const url = new URL(location.href);
		url.search = '';
		url.hash = `c=${await encodeChart(doc)}`;
		await copyText(url.href, m.nmLinkCopied(), m.chCopyFailed());
	}

	const percent = (share: number) =>
		new Intl.NumberFormat(localeState.value, { style: 'percent' }).format(share);

	interface Action {
		id: string;
		icon: NavIcon;
		name: string;
		hint: string;
		run: () => unknown;
	}
	const actions = $derived<Action[]>([
		...(canCopy
			? [
					{
						id: 'copy',
						icon: IconCopy,
						name: m.chCopyPicture(),
						hint: m.chCopyPictureHint(),
						run: copyPicture
					}
				]
			: []),
		...(canShare
			? [{ id: 'share', icon: IconShare, name: m.chShare(), hint: m.chShareHint(), run: share }]
			: []),
		...(canFilm
			? [{ id: 'video', icon: IconFilm, name: m.chVideo(), hint: m.chVideoHint(), run: film }]
			: []),
		...(canSvgExport
			? [{ id: 'svg', icon: IconVector, name: m.chSvg(), hint: m.chSvgHint(), run: vector }]
			: []),
		{ id: 'link', icon: IconLink, name: m.chLink(), hint: m.chLinkHint(), run: link },
		{
			id: 'alt',
			icon: IconAlt,
			name: m.chAlt(),
			hint: m.chAltHint(),
			run: () => copyText(describe(doc, localeState.value), m.chAltCopied(), m.chCopyFailed())
		}
	]);
</script>

<div class="export">
	<button
		type="button"
		class="save"
		disabled={scene.empty || busy !== ''}
		aria-busy={busy !== ''}
		onclick={savePicture}
	>
		{#if busy === 'video'}
			<span class="meter" style:--done={progress} aria-hidden="true"></span>
			{m.chVideoBusy({ percent: percent(progress) })}
		{:else if busy}
			<span class="loading loading-spinner loading-xs" aria-hidden="true"></span>
			{m.chSaving()}
		{:else}
			<IconDownload class="size-4" aria-hidden="true" />{m.chSave()}
		{/if}
	</button>
	<button
		type="button"
		class="more"
		popovertarget="chart-export"
		disabled={scene.empty || busy !== ''}
		aria-label={m.chMore()}
		title={m.chMore()}
	>
		<IconChevron class="size-4" aria-hidden="true" />
	</button>
	<div id="chart-export" popover="auto" class="panel" bind:this={menu}>
		{#each actions as action (action.id)}
			<button
				type="button"
				onclick={() => {
					menu?.hidePopover();
					void action.run();
				}}
			>
				<action.icon class="size-5 shrink-0" aria-hidden="true" />
				<span><b>{action.name}</b><small>{action.hint}</small></span>
			</button>
		{/each}
	</div>
</div>

<style>
	.export {
		display: flex;
	}
	.save,
	.more {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		background: var(--accent);
		padding: 0 1.1rem;
		font-size: 0.9375rem;
		font-weight: 700;
		white-space: nowrap;
		color: var(--accent-ink);
		transition: filter 150ms ease;
	}
	.save {
		position: relative;
		overflow: hidden;
		border-radius: 0.8rem 0 0 0.8rem;
	}
	.more {
		border-left: 1px solid color-mix(in srgb, var(--accent-ink) 30%, transparent);
		border-radius: 0 0.8rem 0.8rem 0;
		padding: 0 0.75rem;
	}
	.save:hover:not(:disabled),
	.more:hover:not(:disabled) {
		filter: brightness(1.08);
	}
	.save:disabled,
	.more:disabled {
		opacity: 0.65;
	}
	.meter {
		position: absolute;
		inset: auto 0 0;
		height: 4px;
		transform: scaleX(var(--done));
		transform-origin: left;
		background: var(--accent-ink);
	}
	.panel {
		position: fixed;
		inset: auto;
		margin: 0.4rem 0;
		width: min(20rem, calc(100vw - 1.5rem));
		max-height: min(30rem, calc(100dvh - 6rem));
		overflow-y: auto;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.4rem;
		color: var(--ink);
		box-shadow: 0 18px 44px -16px rgb(2 12 30 / 0.6);
		position-area: block-end span-inline-start;
		position-try-fallbacks:
			flip-block,
			flip-inline,
			flip-block flip-inline;
	}
	/* Without anchor positioning the menu opens in the middle of the screen. */
	@supports not (position-area: block-end) {
		.panel {
			inset: 0;
			margin: auto;
			height: fit-content;
		}
	}
	.panel button {
		display: flex;
		width: 100%;
		min-height: 3.25rem;
		align-items: center;
		gap: 0.8rem;
		border-radius: 0.7rem;
		padding: 0.45rem 0.75rem;
		text-align: left;
		color: var(--accent);
	}
	.panel button:hover,
	.panel button:focus-visible {
		background: var(--accent-soft);
	}
	.panel span {
		display: grid;
		color: var(--ink);
	}
	.panel b {
		font-size: 0.9rem;
	}
	.panel small {
		font-size: 0.78rem;
		line-height: 1.35;
		color: var(--muted);
	}
	@media (prefers-reduced-motion: no-preference) {
		.panel:popover-open {
			animation: panel-in 150ms ease-out;
		}
	}
	@keyframes panel-in {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
</style>
