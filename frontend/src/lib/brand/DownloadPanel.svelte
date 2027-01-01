<script lang="ts">
	/** The files of what is on the stage: in a chosen size, as SVG, copied or shared. */
	import IconCopy from '~icons/lucide/copy';
	import IconDownload from '~icons/lucide/download';
	import IconPhoto from '~icons/lucide/image-down';
	import IconLink from '~icons/lucide/link';
	import IconShare from '~icons/lucide/share-2';
	import { PNG_SIZES } from '#lib/brandAssets.js';
	import { brandFileName } from '#lib/brandTemplate.js';
	import { m } from '#lib/paraglide/messages.js';
	import { saveFile } from '#lib/saveFile.js';
	import { copyText, toasts } from '#lib/toast.svelte.js';
	import type { Studio } from './studio.svelte.js';

	let {
		studio,
		width = $bindable(),
		link
	}: {
		studio: Studio;
		/** Of the PNGs, in pixels. */
		width: number;
		/** The address that opens this draft. */
		link: () => string;
	} = $props();

	const FROM = 16;
	const TO = 8192;
	const id = $props.id();
	let own = $state(false);
	let typed = $state('4096');
	let left = $state(false);
	const fits = (text: string) => Number(text) >= FROM && Number(text) <= TO;
	const wrong = $derived(own && left && !fits(typed));

	function useOwn() {
		own = true;
		if (fits(typed)) width = Math.round(Number(typed));
	}
	function type(text: string) {
		typed = text;
		if (fits(text)) width = Math.round(Number(text));
	}

	let canShare = $state(false);
	let canCopy = $state(false);
	$effect(() => {
		const probe = new File([''], 'logo.png', { type: 'image/png' });
		canShare = navigator.canShare?.({ files: [probe] }) ?? false;
		canCopy = typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;
	});

	let busy = $state<'' | 'png' | 'svg' | 'photo'>('');
	async function save(what: 'png' | 'svg' | 'photo') {
		if (busy) return;
		busy = what;
		try {
			const { blob, name } =
				what === 'photo'
					? await studio.photoFile()
					: what === 'svg'
						? { blob: await studio.svgFile(), name: brandFileName(studio.asset.id, 'svg') }
						: {
								blob: await studio.pngFile(width),
								name: brandFileName(studio.asset.id, 'png', width)
							};
			saveFile(blob, name);
			toasts.show(m.brandSavedAs({ name }));
		} catch {
			toasts.show(m.brandDownloadFailed(), { tone: 'error' });
		} finally {
			busy = '';
		}
	}
	export const savePng = () => save('png');

	async function copyPicture() {
		try {
			// Safari only allows this when the promise is handed over inside the click.
			await navigator.clipboard.write([new ClipboardItem({ 'image/png': studio.pngFile(width) })]);
			toasts.show(m.chPictureCopied());
		} catch {
			toasts.show(m.chCopyFailed(), { tone: 'error' });
		}
	}
	async function share() {
		try {
			const name = brandFileName(studio.asset.id, 'png', width);
			const file = new File([await studio.pngFile(width)], name, { type: 'image/png' });
			await navigator.share({ files: [file] });
		} catch (error) {
			// Closing the share sheet is not a failure.
			if ((error as DOMException)?.name !== 'AbortError')
				toasts.show(m.brandDownloadFailed(), { tone: 'error' });
		}
	}

	const MAIN_BUTTON =
		'flex min-h-[3.4rem] w-full items-center gap-[0.8rem] rounded-2xl border border-accent bg-accent px-[1.1rem] py-[0.55rem] text-left leading-[1.25] font-extrabold text-accent-ink transition-[transform,border-color,filter] duration-150 ease-[ease] hover:brightness-[1.06] active:scale-[0.98] aria-disabled:cursor-progress focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none';
	const SECOND_BUTTON =
		'flex min-h-[3.4rem] w-full items-center gap-[0.8rem] rounded-2xl border border-line bg-card px-[1.1rem] py-[0.55rem] text-left leading-[1.25] font-extrabold text-strong transition-[transform,border-color,filter] duration-150 ease-[ease] hover:border-accent active:scale-[0.98] aria-disabled:cursor-progress focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none';
	const SMALL_TEXT = 'block text-[0.78rem] font-semibold tabular-nums';
</script>

<section aria-labelledby="brand-files">
	<h2 id="brand-files">{m.brandFiles()}</h2>

	{#if studio.ground === 'photo' && studio.photo}
		<button
			type="button"
			class={[MAIN_BUTTON, 'mt-3']}
			aria-disabled={busy !== ''}
			onclick={() => save('photo')}
		>
			<IconPhoto class="size-5" aria-hidden="true" />
			{busy === 'photo' ? m.brandRendering() : m.brandPhotoSave()}
		</button>
		<p class="mt-2 text-[0.8rem] leading-normal text-muted">{m.brandPhotoNote()}</p>
	{/if}

	<div
		class="mt-3 grid grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.4fr)] gap-[0.2rem] rounded-full border border-line bg-page p-[0.2rem]"
		role="group"
		aria-label={m.brandPngSize()}
	>
		{#each PNG_SIZES as size (size)}
			<button
				type="button"
				class="min-h-11 rounded-full text-sm font-bold tabular-nums text-muted transition-colors duration-150 ease-[ease] aria-pressed:bg-accent-soft aria-pressed:text-accent focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
				aria-pressed={!own && width === size}
				onclick={() => {
					own = false;
					width = size;
				}}>{size}</button
			>
		{/each}
		<button
			type="button"
			class="min-h-11 rounded-full text-sm font-bold tabular-nums text-muted transition-colors duration-150 ease-[ease] aria-pressed:bg-accent-soft aria-pressed:text-accent focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
			aria-pressed={own}
			onclick={useOwn}>{m.brandCustomSize()}</button
		>
	</div>
	{#if own}
		<label class="mt-[0.7rem] block text-[0.85rem] font-bold">
			{m.brandCustomWidth()}
			<input
				type="text"
				class="mt-[0.3rem] block min-h-11 w-full rounded-xl border border-line bg-page px-[0.8rem] text-base tabular-nums aria-[invalid=true]:border-error focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent"
				inputmode="numeric"
				autocomplete="off"
				aria-invalid={wrong}
				aria-describedby={wrong ? `${id}-range` : undefined}
				value={typed}
				oninput={(event) => type(event.currentTarget.value.trim())}
				onfocus={() => (left = false)}
				onblur={() => (left = true)}
			/>
		</label>
		{#if wrong}
			<p
				id="{id}-range"
				class="mt-[0.35rem] text-[0.8rem] font-semibold text-[color-mix(in_srgb,var(--color-error)_70%,var(--ink))]"
			>
				{m.brandCustomRange({ from: FROM, to: TO })}
			</p>
		{/if}
	{/if}

	<div class="mt-3 grid gap-[0.6rem]">
		<button
			type="button"
			class={studio.photo && studio.ground === 'photo' ? SECOND_BUTTON : MAIN_BUTTON}
			aria-disabled={busy !== ''}
			onclick={() => save('png')}
		>
			<IconDownload class="size-5" aria-hidden="true" />
			<span>
				{busy === 'png' ? m.brandRendering() : m.brandPng()}
				<small class={[SMALL_TEXT, studio.photo && studio.ground === 'photo' && 'text-muted']}>
					{m.brandPixels({
						width: width,
						height: Math.max(1, Math.round(width * studio.ratio))
					})}
				</small>
			</span>
		</button>
		<button
			type="button"
			class={SECOND_BUTTON}
			aria-disabled={busy !== ''}
			onclick={() => save('svg')}
		>
			<IconDownload class="size-5" aria-hidden="true" />
			<span>
				{busy === 'svg' ? m.brandRendering() : m.brandSvg()}
				{#if studio.asset.text}<small class={[SMALL_TEXT, 'text-muted']}>{m.brandEditable()}</small
					>{/if}
			</span>
		</button>
	</div>

	<div class="mt-2 flex flex-wrap gap-x-[1.1rem] gap-y-[0.15rem]">
		{#if canCopy}
			<button
				type="button"
				class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-lg text-sm font-bold text-accent hover:underline hover:underline-offset-[0.2em] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent"
				onclick={copyPicture}
			>
				<IconCopy class="size-4" aria-hidden="true" />{m.chCopyPicture()}
			</button>
		{/if}
		{#if canShare}
			<button
				type="button"
				class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-lg text-sm font-bold text-accent hover:underline hover:underline-offset-[0.2em] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent"
				onclick={share}
			>
				<IconShare class="size-4" aria-hidden="true" />{m.chShare()}
			</button>
		{/if}
		<button
			type="button"
			class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-lg text-sm font-bold text-accent hover:underline hover:underline-offset-[0.2em] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent"
			onclick={() => copyText(link(), m.docsLinkCopied(), m.toastCopyFailed())}
		>
			<IconLink class="size-4" aria-hidden="true" />{m.brandCopyDraft()}
		</button>
	</div>
</section>
