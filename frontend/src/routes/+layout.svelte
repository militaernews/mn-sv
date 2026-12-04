<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { beforeNavigate, onNavigate } from '$app/navigation';
	import { page, updated } from '$app/state';
	import SiteHeader from '#lib/SiteHeader.svelte';
	import InstallHint from '#lib/InstallHint.svelte';
	import ScrollProgress from '#lib/ScrollProgress.svelte';
	import ScrollTop from '#lib/ScrollTop.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { startPrefs } from '#lib/prefs.svelte.js';
	import { startTelegram } from '#lib/telegram.js';

	let { children } = $props();

	// After a deploy the old build's chunks are gone. Instead of failing to load the
	// next page's module, switch to a full page load that picks up the new build.
	beforeNavigate(({ willUnload, to }) => {
		if (updated.current && !willUnload && to?.url) location.href = to.url.href;
	});

	// Smooth cross-page transitions where the browser supports it.
	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		if (navigation.from?.url.pathname === navigation.to?.url.pathname) return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});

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
		// Error pages always scroll normally, even on a tool's path.
		const appShell = ['/geo', '/viz'].includes(page.url.pathname) && !page.error;
		document.body.classList.toggle('app-shell', appShell);
	});
</script>

<ScrollProgress />
<SiteHeader />

{@render children()}

<ScrollTop />
<InstallHint />
