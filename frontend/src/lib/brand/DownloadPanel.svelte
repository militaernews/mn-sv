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
</script>

<section aria-labelledby="brand-files">
	<h2 id="brand-files">{m.brandFiles()}</h2>

	{#if studio.ground === 'photo' && studio.photo}
		<button type="button" class="main" aria-disabled={busy !== ''} onclick={() => save('photo')}>
			<IconPhoto class="size-5" aria-hidden="true" />
			{busy === 'photo' ? m.brandRendering() : m.brandPhotoSave()}
		</button>
		<p class="note">{m.brandPhotoNote()}</p>
	{/if}

	<div class="sizes" role="group" aria-label={m.brandPngSize()}>
		{#each PNG_SIZES as size (size)}
			<button
				type="button"
				aria-pressed={!own && width === size}
				onclick={() => {
					own = false;
					width = size;
				}}>{size}</button
			>
		{/each}
		<button type="button" aria-pressed={own} onclick={useOwn}>{m.brandCustomSize()}</button>
	</div>
	{#if own}
		<label class="own">
			{m.brandCustomWidth()}
			<input
				type="text"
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
			<p id="{id}-range" class="wrong">{m.brandCustomRange({ from: FROM, to: TO })}</p>
		{/if}
	{/if}

	<div class="files">
		<button
			type="button"
			class={['main', studio.photo && studio.ground === 'photo' && 'is-second']}
			aria-disabled={busy !== ''}
			onclick={() => save('png')}
		>
			<IconDownload class="size-5" aria-hidden="true" />
			<span>
				{busy === 'png' ? m.brandRendering() : m.brandPng()}
				<small>
					{m.brandPixels({
						width: width,
						height: Math.max(1, Math.round(width * studio.ratio))
					})}
				</small>
			</span>
		</button>
		<button
			type="button"
			class="main is-second"
			aria-disabled={busy !== ''}
			onclick={() => save('svg')}
		>
			<IconDownload class="size-5" aria-hidden="true" />
			<span>
				{busy === 'svg' ? m.brandRendering() : m.brandSvg()}
				{#if studio.asset.text}<small>{m.brandEditable()}</small>{/if}
			</span>
		</button>
	</div>

	<div class="more">
		{#if canCopy}
			<button type="button" onclick={copyPicture}>
				<IconCopy class="size-4" aria-hidden="true" />{m.chCopyPicture()}
			</button>
		{/if}
		{#if canShare}
			<button type="button" onclick={share}>
				<IconShare class="size-4" aria-hidden="true" />{m.chShare()}
			</button>
		{/if}
		<button type="button" onclick={() => copyText(link(), m.docsLinkCopied(), m.toastCopyFailed())}>
			<IconLink class="size-4" aria-hidden="true" />{m.brandCopyDraft()}
		</button>
	</div>
</section>

<style>
	.sizes {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(0, 1.4fr);
		gap: 0.2rem;
		margin-top: 0.75rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--bg);
		padding: 0.2rem;
	}
	.sizes button {
		min-height: 2.75rem;
		border-radius: 999px;
		font-size: 0.875rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	.sizes button[aria-pressed='true'] {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.own {
		display: block;
		margin-top: 0.7rem;
		font-size: 0.85rem;
		font-weight: 700;
	}
	.own input {
		display: block;
		width: 100%;
		min-height: 2.75rem;
		margin-top: 0.3rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--bg);
		padding-inline: 0.8rem;
		font-size: 1rem;
		font-variant-numeric: tabular-nums;
	}
	.own input[aria-invalid='true'] {
		border-color: var(--color-error);
	}
	.wrong {
		margin-top: 0.35rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: color-mix(in srgb, var(--color-error) 70%, var(--ink));
	}
	.files {
		display: grid;
		gap: 0.6rem;
		margin-top: 0.75rem;
	}
	.main {
		display: flex;
		width: 100%;
		min-height: 3.4rem;
		align-items: center;
		gap: 0.8rem;
		border: 1px solid var(--accent);
		border-radius: 1rem;
		background: var(--accent);
		padding: 0.55rem 1.1rem;
		text-align: left;
		font-weight: 800;
		line-height: 1.25;
		color: var(--accent-ink);
		transition:
			transform 150ms ease,
			border-color 150ms ease,
			filter 150ms ease;
	}
	h2 + .main {
		margin-top: 0.75rem;
	}
	.main:hover {
		filter: brightness(1.06);
	}
	.main:active {
		transform: scale(0.98);
	}
	.main small {
		display: block;
		font-size: 0.78rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.main.is-second {
		border-color: var(--line);
		background: var(--card);
		color: var(--strong);
	}
	.main.is-second:hover {
		border-color: var(--accent);
		filter: none;
	}
	.main.is-second small {
		color: var(--muted);
	}
	.main[aria-disabled='true'] {
		cursor: progress;
	}
	.note {
		margin-top: 0.5rem;
		font-size: 0.8rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.more {
		display: flex;
		flex-wrap: wrap;
		gap: 0.15rem 1.1rem;
		margin-top: 0.5rem;
	}
	.more button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border-radius: 0.5rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.more button:hover {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.sizes button:focus-visible,
	.own input:focus-visible,
	.main:focus-visible,
	.more button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		.main,
		.sizes button {
			transition: none;
		}
	}
</style>
