<script lang="ts">
	/** A preview of one advert as card, banner or poster, in the advert's own colours. */
	import IconMegaphone from '~icons/lucide/megaphone';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import IconNewspaper from '~icons/fluent-emoji/newspaper';
	import type { Ad } from './types.js';
	import { t } from './i18n.js';

	let { ad, lang = 'en' }: { ad: Ad; lang?: string } = $props();

	const text = $derived(ad.text[lang] ?? ad.text.en ?? { title: '', body: '', cta: '' });
	const variant = $derived(ad.style?.variant ?? 'card');
	const style = $derived(
		[
			`--ad-bg:${ad.style?.background ?? '#0c3a6b'}`,
			`--ad-fg:${ad.style?.color ?? '#e6f6ff'}`,
			`--ad-accent:${ad.style?.accent ?? '#2ec5ff'}`
		].join(';')
	);
</script>

<article class="ad ad-{variant}" {style}>
	<span class="ad-label"
		><IconMegaphone class="size-3" aria-hidden="true" /> {t('advertLabel')}</span
	>
	<div class="ad-media" aria-hidden="true">
		{#if ad.video && ad.videoKind === 'video'}
			<video src={ad.video} autoplay muted loop playsinline></video>
		{:else if ad.video || ad.image}
			<img src={ad.video ?? ad.image} alt="" loading="lazy" />
		{:else if ad.emoji && ad.emoji !== '📰'}
			<span>{ad.emoji}</span>
		{:else}
			<IconNewspaper class="size-8" aria-hidden="true" />
		{/if}
	</div>
	<div class="ad-body">
		<strong>{text.title || '…'}</strong>
		<p>{text.body}</p>
		<span class="ad-cta"
			>{text.cta || '…'} <IconArrowUpRight class="size-3.5" aria-hidden="true" /></span
		>
	</div>
</article>

<style>
	.ad {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.9rem;
		overflow: hidden;
		border-radius: 1rem;
		padding: 1rem;
		background: var(--ad-bg);
		color: var(--ad-fg);
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.12);
	}
	.ad-poster {
		flex-direction: column;
		text-align: center;
		padding-top: 2rem;
	}
	.ad-banner {
		padding: 0.6rem 0.9rem;
	}
	.ad-label {
		position: absolute;
		top: 0.55rem;
		right: 0.6rem;
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.25);
		padding: 0.1rem 0.5rem;
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.ad-media {
		display: grid;
		flex-shrink: 0;
		place-items: center;
		width: 3.5rem;
		height: 3.5rem;
		overflow: hidden;
		border-radius: 0.8rem;
		background: rgb(255 255 255 / 0.1);
		font-size: 1.9rem;
	}
	.ad-banner .ad-media {
		width: 2.5rem;
		height: 2.5rem;
		font-size: 1.4rem;
	}
	.ad-media img,
	.ad-media video {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.ad-body {
		min-width: 0;
		flex: 1;
	}
	.ad-body strong {
		display: block;
		padding-right: 4.5rem;
		font-weight: 800;
		overflow-wrap: anywhere;
	}
	.ad-poster .ad-body strong {
		padding-right: 0;
	}
	.ad-body p {
		margin-top: 0.15rem;
		font-size: 0.875rem;
		opacity: 0.8;
	}
	.ad-cta {
		margin-top: 0.6rem;
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		border-radius: 999px;
		background: var(--ad-accent);
		padding: 0.35rem 0.85rem;
		font-size: 0.8rem;
		font-weight: 800;
		color: #06142a;
	}
	.ad-banner .ad-body p {
		display: none;
	}
</style>
