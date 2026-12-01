<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import SiteHeader from '#lib/SiteHeader.svelte';
	import InstallHint from '#lib/InstallHint.svelte';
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
	});

	$effect(() => {
		document.documentElement.lang = localeState.value;
		// Full-viewport tools fill the space left by the site header instead of
		// guessing its height, so the page never grows past the screen.
		const appShell = ['/geo', '/viz'].includes(page.url.pathname);
		document.body.classList.toggle('app-shell', appShell);
	});
</script>

<SiteHeader />

{@render children()}

<InstallHint />
