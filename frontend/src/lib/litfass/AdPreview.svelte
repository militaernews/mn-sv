<script lang="ts">
	/** The live preview next to the advert form, with a switch for the preview language. */
	import SearchSelect from '#lib/SearchSelect.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import AdCard from './AdCard.svelte';
	import { asAd, hasAb, previewDraft, type Draft } from './adForm.js';
	import { t } from './i18n.js';

	let { draft, id = 'preview' }: { draft: Draft; id?: string } = $props();

	// svelte-ignore state_referenced_locally
	let lang = $state(localeState.value === 'de' ? 'de' : 'en');
	/** Which side of the A/B test the preview shows. */
	let variant = $state<'a' | 'b'>('a');
	const languages = $derived([
		{ value: 'en', label: t('langEn'), icon: '🇬🇧' },
		{ value: 'de', label: t('langDe'), icon: '🇩🇪' }
	]);
	const complete = $derived(
		hasAb(draft) && draft.ab.title.trim() && draft.ab.body.trim() && draft.ab.cta.trim()
	);
	const ad = $derived(asAd(previewDraft(draft, variant), id));
	// The B variant is an English alternative, so it is always previewed in English.
	const previewLang = $derived(variant === 'b' ? 'en' : lang);
	const fallback = $derived(previewLang === 'de' && !draft.de.title.trim());
</script>

<aside class="space-y-3" aria-labelledby="lf-preview-title">
	<div class="flex items-end justify-between gap-3">
		<h2
			id="lf-preview-title"
			class="text-xs font-extrabold tracking-wider text-[var(--muted)] uppercase"
		>
			{t('preview')}
		</h2>
		<div class="w-40">
			<label for="lf-preview-lang" class="sr-only">{t('previewLanguage')}</label>
			<SearchSelect
				id="lf-preview-lang"
				label={t('previewLanguage')}
				options={languages}
				clearable={false}
				bind:value={lang}
			/>
		</div>
	</div>
	<AdCard {ad} lang={previewLang} />
	{#if complete}
		<div class="join" role="group" aria-label={t('abVariant')}>
			<button
				type="button"
				class="btn join-item btn-xs"
				class:btn-primary={variant === 'a'}
				aria-pressed={variant === 'a'}
				onclick={() => (variant = 'a')}>A</button
			>
			<button
				type="button"
				class="btn join-item btn-xs"
				class:btn-primary={variant === 'b'}
				aria-pressed={variant === 'b'}
				onclick={() => (variant = 'b')}>B</button
			>
		</div>
	{/if}
	{#if fallback}
		<p class="text-xs text-[var(--muted)]">{t('langDeMissing')}</p>
	{/if}
</aside>
