<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import SiteHeader from '#lib/SiteHeader.svelte';
	import InstallHint from '#lib/InstallHint.svelte';
	import BackToTop from '#lib/BackToTop.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { startPrefs } from '#lib/prefs.svelte.js';
	import { startTelegram } from '#lib/telegram.js';

	let { children } = $props();

	onMount(() => {
		startPrefs();
		startTelegram();
		if (import.meta.env.PROD && 'serviceWorker' in navigator) {
			navigator.serviceWorker.register('/sw.js').catch(() => {});
		}

		const header = document.body.querySelector('header');
		const updateHeaderHeight = () =>
			document.documentElement.style.setProperty(
				'--app-header-height',
				`${header?.getBoundingClientRect().height ?? 0}px`
			);
		updateHeaderHeight();
		const observer = header ? new ResizeObserver(updateHeaderHeight) : null;
		if (header && observer) observer.observe(header);
		return () => observer?.disconnect();
	});

	$effect(() => {
		document.documentElement.lang = localeState.value;
	});
</script>

<svelte:head>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		href="https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;600;800&display=swap"
		rel="stylesheet"
	/>
</svelte:head>

<SiteHeader />

{@render children()}

<InstallHint />
<BackToTop />
