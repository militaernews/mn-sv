<script lang="ts">
	import { SITE_URL } from './site.js';
	import { localeState } from './locale.svelte.js';

	let {
		title,
		description,
		path,
		image = '/img/channels/MilitaerNews.webp',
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
	const imageUrl = $derived(SITE_URL + image);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={canonical} />
	<meta property="og:type" content={type} />
	<meta property="og:site_name" content="MilitärNews" />
	<meta property="og:locale" content={localeState.value === 'de' ? 'de_DE' : 'en_US'} />
	<meta property="og:locale:alternate" content={localeState.value === 'de' ? 'en_US' : 'de_DE'} />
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
