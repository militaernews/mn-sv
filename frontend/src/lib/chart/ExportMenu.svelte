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

<div class="export flex">
	<button
		type="button"
		class="save relative inline-flex min-h-11 items-center justify-center gap-2 overflow-hidden rounded-l-[0.8rem] bg-accent px-[1.1rem] text-[0.9375rem] font-bold whitespace-nowrap text-accent-ink transition-[filter] duration-150 enabled:hover:brightness-110 disabled:opacity-65"
		disabled={scene.empty || busy !== ''}
		aria-busy={busy !== ''}
		onclick={savePicture}
	>
		{#if busy === 'video'}
			<span
				class="meter absolute right-0 bottom-0 left-0 h-1 origin-left bg-accent-ink [transform:scaleX(var(--done))]"
				style:--done={progress}
				aria-hidden="true"
			></span>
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
		class="more inline-flex min-h-11 items-center justify-center gap-2 rounded-r-[0.8rem] border-l border-[color-mix(in_srgb,var(--accent-ink)_30%,transparent)] bg-accent px-3 text-[0.9375rem] font-bold whitespace-nowrap text-accent-ink transition-[filter] duration-150 enabled:hover:brightness-110 disabled:opacity-65"
		popovertarget="chart-export"
		disabled={scene.empty || busy !== ''}
		aria-label={m.chMore()}
		title={m.chMore()}
	>
		<IconChevron class="size-4" aria-hidden="true" />
	</button>
	<div
		id="chart-export"
		popover="auto"
		class="panel fixed inset-auto m-[0.4rem_0] max-h-[min(30rem,calc(100dvh_-_6rem))] w-[min(20rem,calc(100vw_-_1.5rem))] overflow-y-auto rounded-2xl border border-line bg-card p-[0.4rem] text-ink shadow-[0_18px_44px_-16px_rgb(2_12_30/0.6)] [position-area:block-end_span-inline-start] [position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline] motion-safe:[&:popover-open]:animate-[panel-in_150ms_ease-out] supports-[not_(position-area:block-end)]:inset-0 supports-[not_(position-area:block-end)]:m-auto supports-[not_(position-area:block-end)]:h-fit"
		bind:this={menu}
	>
		{#each actions as action (action.id)}
			<button
				type="button"
				class="flex min-h-[3.25rem] w-full items-center gap-[0.8rem] rounded-[0.7rem] px-3 py-[0.45rem] text-left text-accent hover:bg-accent-soft focus-visible:bg-accent-soft"
				onclick={() => {
					menu?.hidePopover();
					void action.run();
				}}
			>
				<action.icon class="size-5 shrink-0" aria-hidden="true" />
				<span class="grid text-ink"
					><b class="text-[0.9rem]">{action.name}</b><small
						class="text-[0.78rem] leading-[1.35] text-muted">{action.hint}</small
					></span
				>
			</button>
		{/each}
	</div>
</div>

<style>
	@keyframes -global-panel-in {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
</style>
