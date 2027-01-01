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

<section
	class={['preview grid min-w-0 gap-3', (all || open) && 'is-open']}
	aria-labelledby="lf-preview-title"
>
	<h2 id="lf-preview-title" class="text-xs font-extrabold tracking-[0.06em] uppercase text-muted">
		{m.litfassPreview()}
	</h2>
	{#if texts.length > 1}
		<FilterChips small label={m.litfassPreviewLanguage()} options={texts} bind:value={shown} />
	{/if}
	{#if shown !== 'ab' && shown !== 'en' && !isStarted(draft[shown])}
		<p class="note text-[0.8rem] text-muted">
			{m.litfassLangFallback({ language: LANG_NAMES[shown]() })}
		</p>
	{/if}

	<div
		class={[
			'shapes grid min-w-0 gap-4',
			(all || open) &&
				'max-lg:grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] max-lg:items-start'
		]}
	>
		{#each SHAPES as shape (shape.id)}
			{const picked = $derived(draft.variant === shape.id)}
			<figure
				class={[
					picked && 'is-picked',
					'min-w-0 [&_.litfass-ad]:transition-[box-shadow] [&_.litfass-ad]:duration-[150ms] [&_.litfass-ad]:ease-[ease]',
					!picked && !(all || open) && 'max-lg:hidden',
					(all || open) && 'motion-safe:animate-[lf-preview-come_200ms_ease-out]',
					picked && '[&_.litfass-ad]:[box-shadow:0_0_0_2px_var(--bg),0_0_0_4px_var(--accent)]'
				]}
			>
				<figcaption
					class={[
						'mb-1 flex min-h-7 items-center justify-between gap-3 text-[0.8rem] font-semibold',
						picked ? 'text-strong' : 'text-muted'
					]}
				>
					{shape.label()}
					{#if picked}
						<span class="picked inline-flex items-center gap-1 text-accent"
							><IconCheck class="size-3.5" aria-hidden="true" />{m.litfassPicked()}</span
						>
					{:else}
						<button
							type="button"
							class="relative rounded-full px-3 py-[0.2rem] font-bold text-accent after:absolute after:inset-x-0 after:-inset-y-[0.6rem] after:content-[''] hover:bg-accent-soft"
							onclick={() => (draft.variant = shape.id)}
							aria-label="{m.litfassUse()}: {shape.label()}">{m.litfassUse()}</button
						>
					{/if}
				</figcaption>
				<AdCard {ad} {lang} variant={shape.id} {sample} />
			</figure>
		{/each}
		<figure
			class={[
				'is-chat min-w-0',
				!(all || open) && 'max-lg:hidden',
				(all || open) && 'motion-safe:animate-[lf-preview-come_200ms_ease-out]'
			]}
		>
			<figcaption
				class="mb-1 flex min-h-7 items-center justify-between gap-3 text-[0.8rem] font-semibold text-muted"
			>
				{m.litfassInChat()}
			</figcaption>
			<div class="talk grid max-w-[19rem] gap-1" {lang}>
				<p
					class="bubble grid gap-[0.15rem] rounded-t-2xl rounded-b-[0.35rem] border border-line bg-card px-[0.85rem] py-[0.6rem] text-[0.9rem] [overflow-wrap:anywhere]"
				>
					<em lang="de" class="text-[0.8rem] text-muted">Anzeige</em>
					<strong class={['text-strong', !text?.title && 'is-sample opacity-[0.55]']}
						>{ad.emoji} {text?.title || sample.title}</strong
					>
					<span class={['whitespace-pre-line', !text?.body && 'is-sample opacity-[0.55]']}
						>{text?.body || sample.body}</span
					>
				</p>
				<span
					class={[
						'answer rounded-t-[0.35rem] rounded-b-2xl border border-line bg-accent-soft p-[0.45rem] text-center text-[0.85rem] font-bold text-strong',
						!text?.cta && 'is-sample opacity-[0.55]'
					]}>{text?.cta || sample.cta}</span
				>
			</div>
		</figure>
	</div>

	{#if clipMissing}<p class="note text-[0.8rem] text-muted">{m.litfassClipMissing()}</p>{/if}
	<div class="more flex flex-wrap gap-2">
		{#if !all}
			<button
				type="button"
				class="toggle-all inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line bg-card px-4 text-[0.85rem] font-bold text-strong transition-[border-color] duration-150 ease-[ease] hover:border-accent lg:hidden"
				aria-expanded={open}
				onclick={() => (open = !open)}
			>
				{open ? m.litfassOneFormat() : m.litfassAllFormats()}
				<IconChevronDown
					class={[
						'size-4 transition-transform duration-[180ms] ease-[ease] motion-reduce:transition-none',
						open && 'rotate-180'
					]}
					aria-hidden="true"
				/>
			</button>
		{/if}
		<button
			type="button"
			class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line bg-card px-4 text-[0.85rem] font-bold text-strong transition-[border-color] duration-150 ease-[ease] hover:border-accent"
			onclick={fullScreen}
		>
			<IconExpand class="size-4" aria-hidden="true" />
			{m.litfassFullScreen()}
		</button>
	</div>
</section>

<style>
	@keyframes -global-lf-preview-come {
		from {
			opacity: 0;
			transform: translateY(0.4rem);
		}
	}
</style>
