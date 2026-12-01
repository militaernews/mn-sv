<script lang="ts">
	/** The live preview next to the advert form, with a switch for the preview language. */
	import SearchSelect from '#lib/SearchSelect.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import AdCard from './AdCard.svelte';
	import { asAd, type Draft } from './adForm.js';
	import { t } from './i18n.js';

	let { draft, id = 'preview' }: { draft: Draft; id?: string } = $props();

	// svelte-ignore state_referenced_locally
	let lang = $state(localeState.value === 'de' ? 'de' : 'en');
	const languages = $derived([
		{ value: 'en', label: t('langEn'), icon: '🇬🇧' },
		{ value: 'de', label: t('langDe'), icon: '🇩🇪' }
	]);
	const fallback = $derived(lang === 'de' && !draft.de.title.trim());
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
	<AdCard ad={asAd(draft, id)} {lang} />
	{#if fallback}
		<p class="text-xs text-[var(--muted)]">{t('langDeMissing')}</p>
	{/if}
</aside>
