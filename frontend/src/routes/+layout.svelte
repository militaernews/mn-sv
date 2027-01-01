<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { afterNavigate, beforeNavigate, onNavigate } from '$app/navigation';
	import { navigating, page, updated } from '$app/state';
	import SiteHeader from '#lib/SiteHeader.svelte';
	import SiteRail from '#lib/SiteRail.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import CommandPalette from '#lib/CommandPalette.svelte';
	import InstallHint from '#lib/InstallHint.svelte';
	import ShortcutsDialog from '#lib/ShortcutsDialog.svelte';
	import BackToTop from '#lib/BackToTop.svelte';
	import Toaster from '#lib/Toaster.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { lockPinchZoom } from '#lib/pinchZoom.js';
	import { startPrefs } from '#lib/prefs.svelte.js';
	import { startTelegram } from '#lib/telegram.js';
	import { trail } from '#lib/trail.svelte.js';
	import { whatsNew } from '#lib/whatsNew.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	// Top progress bar: grows while a navigation is in flight, snaps to the end
	// and fades out when it lands. Kept out of the flow so nothing shifts.
	let progress = $state<'idle' | 'loading' | 'done'>('idle');
	let wasNavigating = false;

	$effect(() => {
		// `navigating` is never null in Kit 3; `to` is set only while a navigation runs.
		const to = navigating.to;
		// Query/hash-only updates (a search syncing to the URL) are not page loads.
		const isPageLoad = !!to && to.url.pathname !== navigating.from?.url.pathname;
		if (isPageLoad) {
			wasNavigating = true;
			progress = 'loading';
		} else if (wasNavigating && !to) {
			wasNavigating = false;
			progress = 'done';
			const timer = setTimeout(() => (progress = 'idle'), 320);
			return () => clearTimeout(timer);
		}
	});

	// After a deploy the old build's chunks are gone. Instead of failing to load the
	// next page's module, switch to a full page load that picks up the new build.
	beforeNavigate(({ willUnload, to, shallow }) => {
		if (updated.current && !willUnload && !shallow && to?.url) location.href = to.url.href;
	});

	// Smooth cross-page transitions where the browser supports it.
	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const from = navigation.from?.url.pathname ?? '';
		const to = navigation.to?.url.pathname ?? '';
		if (from === to) return;
		// Newsmix runs its own transition (with the avatar morph) between its pages;
		// a second one here would cancel it.
		if (from.startsWith('/newsmix') && to.startsWith('/newsmix')) return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});

	// Remember content pages for "jump back in"; the title is set once the page has rendered.
	afterNavigate(({ to, shallow }) => {
		const href = to?.url.pathname;
		if (!href || shallow || page.error) return;
		requestAnimationFrame(() => trail.add(href, document.title));
	});

	// The service worker only sees full page loads. Told about the pages opened inside the app,
	// it can keep those for reading without a connection as well.
	afterNavigate(({ to, type, shallow }) => {
		if (type === 'enter' || shallow || !to || page.error) return;
		navigator.serviceWorker?.controller?.postMessage({ keep: to.url.pathname });
	});

	onMount(() => {
		startPrefs();
		startTelegram();
		whatsNew.check(data.latestChange);
		const unlockPinchZoom = lockPinchZoom();
		if (import.meta.env.PROD && 'serviceWorker' in navigator) {
			// SvelteKit registers /service-worker.js itself; drop the worker that
			// older builds registered at /sw.js so only one stays active.
			navigator.serviceWorker
				.getRegistrations?.()
				.then((registrations) => {
					for (const registration of registrations) {
						const url = (registration.active ?? registration.waiting ?? registration.installing)
							?.scriptURL;
						if (url?.endsWith('/sw.js')) registration.unregister();
					}
				})
				.catch(() => {});
		}
		return unlockPinchZoom;
	});

	// Full-viewport tools fill the space left by the site header instead of
	// guessing its height, so the page never grows past the screen.
	// Error pages always scroll normally, even on a tool's path.
	const appShell = $derived(page.url.pathname === '/geo' && !page.error);
	/** App sections that carry their own navigation and end without the site footer. */
	const FOOTERLESS = ['/litfass', '/viz', '/osint2', '/geo', '/chart', '/newsmix'];
	const footerless = $derived(
		!page.error &&
			FOOTERLESS.some(
				(prefix) => page.url.pathname === prefix || page.url.pathname.startsWith(`${prefix}/`)
			)
	);
	$effect(() => {
		document.documentElement.lang = localeState.value;
	});
</script>

<div
	class={[
		'pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px] transition-opacity',
		progress === 'idle' ? 'opacity-0' : 'opacity-100'
	]}
	aria-hidden="true"
>
	<div
		class={[
			'h-full w-0 rounded-r-full bg-[linear-gradient(90deg,var(--accent),color-mix(in_srgb,var(--accent)_50%,var(--strong)))] shadow-[0_0_10px_color-mix(in_srgb,var(--accent)_70%,transparent)]',
			progress === 'loading' &&
				'w-[85%] transition-[width] duration-[9s] ease-[cubic-bezier(0.15,0.6,0.2,1)] motion-reduce:w-1/2 motion-reduce:transition-none',
			progress === 'done' &&
				'w-full transition-[width] duration-200 ease-out motion-reduce:transition-none'
		]}
	></div>
</div>

<SiteRail />

<a
	href="#main"
	class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-accent-ink"
	onclick={() => document.getElementById('main')?.focus()}>{m.skipToContent()}</a
>

<div class={['app-content lg:pl-[var(--rail-width)]', appShell && 'fills']}>
	<SiteHeader serverViewer={data.viewer} />

	<!-- The skip link's target; focusable so keyboard users land here. -->
	<div id="main" tabindex="-1" class="outline-none">
		{@render children()}
	</div>
	{#if !appShell && !footerless}<SiteFooter />{/if}
</div>

{#if !appShell}<BackToTop />{/if}
<InstallHint />
<CommandPalette />
<ShortcutsDialog />
<Toaster />
