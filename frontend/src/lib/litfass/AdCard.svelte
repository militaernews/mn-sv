<script lang="ts">
	/** An advert the way the litfass package draws it on websites and in Mini Apps: the same
	 *  classes and the same stylesheet, so a preview shows what will really appear. */
	import { browser } from '$app/env';
	import { adStyleVars, injectAdStyles } from '../../../../litfass/src/index.js';
	import type { Ad, AdStyle, AdText } from './types.js';

	let {
		ad,
		lang = 'en',
		variant,
		sample
	}: {
		ad: Ad;
		lang?: string;
		/** Another format than the one the advert has. */
		variant?: AdStyle['variant'];
		/** Shown faintly where a text is still missing. */
		sample?: AdText;
	} = $props();

	if (browser) injectAdStyles();

	const text = $derived(ad.text[lang] ?? ad.text.en);
	const vars = $derived(
		Object.entries(adStyleVars(ad.style))
			.map(([name, value]) => `${name}:${value}`)
			.join(';')
	);
</script>

<div class="litfass-ad litfass-ad--{variant ?? ad.style?.variant ?? 'card'}" style={vars}>
	<!-- German law asks for this word, so it is the same in every language. -->
	<span class="litfass-ad__label" lang="de">Anzeige</span>
	{#if ad.video && ad.videoKind === 'video'}
		<div class="litfass-ad__media">
			<video src={ad.video} autoplay muted loop playsinline></video>
		</div>
	{:else if ad.video || ad.image}
		<div class="litfass-ad__media"><img src={ad.video ?? ad.image} alt="" /></div>
	{:else if ad.emoji}
		<div class="litfass-ad__media" aria-hidden="true">{ad.emoji}</div>
	{/if}
	<div class="litfass-ad__body" {lang}>
		{#each [['title', 'strong'], ['text', 'span'], ['cta', 'span']] as const as [part, tag] (part)}
			{const field = $derived(part === 'text' ? 'body' : part)}
			{const written = $derived(text?.[field]?.trim())}
			<svelte:element this={tag} class={[`litfass-ad__${part}`, !written && 'is-sample']}>
				{written || (sample?.[field] ?? '…')}
			</svelte:element>
		{/each}
	</div>
</div>

<style>
	.is-sample {
		opacity: 0.55;
	}
	.litfass-ad__title,
	.litfass-ad__text {
		overflow-wrap: anywhere;
	}
</style>
