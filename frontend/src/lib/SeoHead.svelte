<script lang="ts">
	import { SITE_URL } from './site.js';
	import { localeState } from './locale.svelte.js';
	import { locales } from './paraglide/runtime.js';

	let {
		title,
		description,
		path,
		image,
		imageAlt = 'MilitärNews',
		type = 'website'
	}: {
		title: string;
		description: string;
		path: string;
		image?: string;
		imageAlt?: string;
		type?: string;
	} = $props();

	const canonical = $derived(SITE_URL + path);

	/** Open Graph locale tags for each UI language. */
	const OG_LOCALES: Record<string, string> = { en: 'en_US', de: 'de_DE', uk: 'uk_UA' };
	const ogLocale = $derived(OG_LOCALES[localeState.value] ?? 'en_US');
	const ogAlternates = $derived(
		locales
			.filter((locale) => locale !== localeState.value)
			.map((locale) => OG_LOCALES[locale] ?? locale)
	);

	/** Tools with a 1200×600 social banner under /img/og. */
	const BANNERS = new Set([
		'newsmix',
		'viz',
		'geo',
		'chart',
		'fwd',
		'socmed',
		'litfass',
		'tartaros',
		'ptb-kit',
		'converters',
		'intel',
		'mn',
		'invite',
		'gift',
		'pricing',
		'about',
		'research',
		'docs',
		'brand',
		'tools',
		'changelog'
	]);
	// A page without its own image gets the banner of its tool, else the channel avatar.
	const resolvedImage = $derived.by(() => {
		if (image) return image;
		const first = path.split('/').filter(Boolean)[0] ?? 'mn';
		return BANNERS.has(first) ? `/img/og/${first}.png` : '/img/channels/MilitaerNews.webp';
	});
	const imageUrl = $derived(SITE_URL + resolvedImage);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={canonical} />
	<meta property="og:type" content={type} />
	<meta property="og:site_name" content="MilitärNews" />
	<meta property="og:locale" content={ogLocale} />
	{#each ogAlternates as alternate (alternate)}
		<meta property="og:locale:alternate" content={alternate} />
	{/each}
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={canonical} />
	<meta property="og:image" content={imageUrl} />
	<meta property="og:image:alt" content={imageAlt} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:site" content="@MilitaerNews" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={imageUrl} />
	<meta name="twitter:image:alt" content={imageAlt} />
</svelte:head>
