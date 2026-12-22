<script lang="ts">
	/** What an advert looks like in every place it can appear, while it is being written. On narrow
	 *  screens only the chosen format shows until the others are asked for. */
	import IconCheck from '~icons/lucide/check';
	import IconChevronDown from '~icons/lucide/chevron-down';
	import IconExpand from '~icons/lucide/expand';
	import { showInterstitial } from '../../../../litfass/src/index.js';
	import FilterChips from '#lib/FilterChips.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import AdCard from './AdCard.svelte';
	import {
		asAd,
		hasAb,
		isPost,
		isStarted,
		LANGS,
		previewDraft,
		type Draft,
		type TextKey
	} from './adForm.js';
	import { LANG_NAMES, SHAPES } from './names.js';

	let {
		draft = $bindable(),
		shown = $bindable(),
		image,
		all = false
	}: {
		draft: Draft;
		/** The text on show: a language or `ab` for the second text. */
		shown: TextKey;
		/** The picture that was sent to the bot for this advert. */
		image?: string;
		/** Show every format on every screen. */
		all?: boolean;
	} = $props();

	let open = $state(false);

	const lang = $derived(shown === 'ab' ? 'en' : shown);
	const texts = $derived([
		...LANGS.filter((key) => key === 'en' || key === shown || isStarted(draft[key])).map((id) => ({
			id: id as TextKey,
			label: LANG_NAMES[id]()
		})),
		...(hasAb(draft) || shown === 'ab' ? [{ id: 'ab' as const, label: m.litfassAbVariant() }] : [])
	]);

	/** The clip of a Telegram post; browsers cannot read it there, so the advert server does. */
	let clip = $state.raw<{ url: string; kind: 'video' | 'gif' }>();
	let clipMissing = $state(false);
	$effect(() => {
		const post = draft.video.trim();
		clip = undefined;
		clipMissing = false;
		if (!isPost(post)) return;
		const stop = new AbortController();
		const timer = setTimeout(async () => {
			try {
				const answer = await fetch(`/litfass/v1/video?url=${encodeURIComponent(post)}`, {
					signal: stop.signal
				});
				if (!answer.ok) throw new Error(String(answer.status));
				clip = await answer.json();
			} catch {
				if (!stop.signal.aborted) clipMissing = true;
			}
		}, 500);
		return () => {
			clearTimeout(timer);
			stop.abort();
		};
	});

	const ad = $derived({
		...asAd(previewDraft(draft, shown === 'ab' ? 'b' : 'a')),
		image,
		video: clip?.url,
		videoKind: clip?.kind
	});
	const text = $derived(ad.text[lang] ?? ad.text.en);
	const sample = $derived({
		title: m.litfassSampleTitle(),
		body: m.litfassSampleBody(),
		cta: m.litfassSampleCta()
	});

	/** The package's own overlay, as it appears before a reward. */
	function fullScreen(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		const opener = event.currentTarget;
		const overlay = showInterstitial(ad, { lang, onClose: () => opener.focus() });
		overlay.querySelector<HTMLElement>('.litfass-interstitial__close')?.focus();
	}
</script>

<section class={['preview', (all || open) && 'is-open']} aria-labelledby="lf-preview-title">
	<h2 id="lf-preview-title">{m.litfassPreview()}</h2>
	{#if texts.length > 1}
		<FilterChips small label={m.litfassPreviewLanguage()} options={texts} bind:value={shown} />
	{/if}
	{#if shown !== 'ab' && shown !== 'en' && !isStarted(draft[shown])}
		<p class="note">{m.litfassLangFallback({ language: LANG_NAMES[shown]() })}</p>
	{/if}

	<div class="shapes">
		{#each SHAPES as shape (shape.id)}
			{const picked = $derived(draft.variant === shape.id)}
			<figure class={[picked && 'is-picked']}>
				<figcaption>
					{shape.label()}
					{#if picked}
						<span class="picked"
							><IconCheck class="size-3.5" aria-hidden="true" />{m.litfassPicked()}</span
						>
					{:else}
						<button
							type="button"
							onclick={() => (draft.variant = shape.id)}
							aria-label="{m.litfassUse()}: {shape.label()}">{m.litfassUse()}</button
						>
					{/if}
				</figcaption>
				<AdCard {ad} {lang} variant={shape.id} {sample} />
			</figure>
		{/each}
		<figure class="is-chat">
			<figcaption>{m.litfassInChat()}</figcaption>
			<div class="talk" {lang}>
				<p class="bubble">
					<em lang="de">Anzeige</em>
					<strong class={[!text?.title && 'is-sample']}
						>{ad.emoji} {text?.title || sample.title}</strong
					>
					<span class={[!text?.body && 'is-sample']}>{text?.body || sample.body}</span>
				</p>
				<span class={['answer', !text?.cta && 'is-sample']}>{text?.cta || sample.cta}</span>
			</div>
		</figure>
	</div>

	{#if clipMissing}<p class="note">{m.litfassClipMissing()}</p>{/if}
	<div class="more">
		{#if !all}
			<button type="button" class="toggle-all" aria-expanded={open} onclick={() => (open = !open)}>
				{open ? m.litfassOneFormat() : m.litfassAllFormats()}
				<IconChevronDown class="size-4" aria-hidden="true" />
			</button>
		{/if}
		<button type="button" onclick={fullScreen}>
			<IconExpand class="size-4" aria-hidden="true" />
			{m.litfassFullScreen()}
		</button>
	</div>
</section>

<style>
	.preview {
		display: grid;
		gap: 0.75rem;
		min-width: 0;
	}
	h2 {
		font-size: 0.75rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.shapes {
		display: grid;
		gap: 1rem;
		min-width: 0;
	}
	figure {
		min-width: 0;
	}
	figcaption {
		display: flex;
		min-height: 1.75rem;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin-bottom: 0.25rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--muted);
	}
	.is-picked figcaption {
		color: var(--strong);
	}
	.picked {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		color: var(--accent);
	}
	figcaption button {
		position: relative;
		border-radius: 999px;
		padding: 0.2rem 0.75rem;
		font-weight: 700;
		color: var(--accent);
	}
	figcaption button::after {
		content: '';
		position: absolute;
		inset: -0.6rem 0;
	}
	figcaption button:hover {
		background: var(--accent-soft);
	}
	figure:not(.is-chat) > :global(.litfass-ad) {
		transition: box-shadow 150ms ease;
	}
	.is-picked > :global(.litfass-ad) {
		box-shadow:
			0 0 0 2px var(--bg),
			0 0 0 4px var(--accent);
	}
	.is-sample {
		opacity: 0.55;
	}
	.talk {
		display: grid;
		max-width: 19rem;
		gap: 0.25rem;
	}
	.bubble {
		display: grid;
		gap: 0.15rem;
		border: 1px solid var(--line);
		border-radius: 1rem 1rem 0.35rem 0.35rem;
		background: var(--card);
		padding: 0.6rem 0.85rem;
		font-size: 0.9rem;
		overflow-wrap: anywhere;
	}
	.bubble em {
		font-size: 0.8rem;
		color: var(--muted);
	}
	.bubble strong {
		color: var(--strong);
	}
	.bubble span {
		white-space: pre-line;
	}
	.answer {
		border: 1px solid var(--line);
		border-radius: 0.35rem 0.35rem 1rem 1rem;
		background: var(--accent-soft);
		padding: 0.45rem;
		text-align: center;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--strong);
	}
	.note {
		font-size: 0.8rem;
		color: var(--muted);
	}
	.more {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.more button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 1rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.more button:hover {
		border-color: var(--accent);
	}
	.toggle-all :global(svg) {
		transition: transform 180ms ease;
	}
	.toggle-all[aria-expanded='true'] :global(svg) {
		transform: rotate(180deg);
	}
	@media (min-width: 64rem) {
		.toggle-all {
			display: none !important;
		}
	}
	@media (max-width: 63.99rem) {
		.preview:not(.is-open) figure:not(.is-picked) {
			display: none;
		}
		.preview.is-open .shapes {
			grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
			align-items: start;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.preview.is-open figure {
			animation: come 200ms ease-out;
		}
	}
	@keyframes come {
		from {
			opacity: 0;
			transform: translateY(0.4rem);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.toggle-all :global(svg) {
			transition: none;
		}
	}
</style>
