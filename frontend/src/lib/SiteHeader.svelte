<script lang="ts">
	import LoadingImage from '#lib/LoadingImage.svelte';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { afterNavigate } from '$app/navigation';
	import { fade, fly } from 'svelte/transition';
	import { online } from 'svelte/reactivity/window';
	import { cubicOut } from 'svelte/easing';
	import IconChevronDown from '~icons/lucide/chevron-down';
	import IconLock from '~icons/lucide/lock';
	import IconMenu from '~icons/lucide/menu';
	import IconSearch from '~icons/lucide/search';
	import IconSettings from '~icons/lucide/settings';
	import IconShield from '~icons/lucide/shield';
	import IconUser from '~icons/lucide/user-round';
	import IconWifiOff from '~icons/lucide/wifi-off';
	import IconX from '~icons/lucide/x';
	import { m } from './paraglide/messages.js';
	import { contentLang, localeState } from './locale.svelte.js';
	import { prefs } from './prefs.svelte.js';
	import { PROJECTS } from './projects.js';
	import { AUTH_FLOW, viewer, type ViewerPayload } from './viewer.svelte.js';
	import { isUnder, SITE_PAGES } from './sitePages.js';
	import { modKey } from './shortcuts.svelte.js';
	import { whatsNew } from './whatsNew.svelte.js';
	import { openPalette } from './CommandPalette.svelte';

	/**
	 * The viewer the server rendered this page with, when the page was not
	 * prerendered (see the root layout load). Prerendered pages are shared by
	 * everyone, pass null here, and the browser resolves the viewer after load.
	 */
	let { serverViewer = null }: { serverViewer?: ViewerPayload | null } = $props();

	/** What the header shows: a fresh browser answer wins (it follows sign-in
	 * and sign-out), then the server render, and nothing before either. */
	const shown = $derived.by(() => {
		if (viewer.loaded) return { signedIn: viewer.signedIn, isAdmin: viewer.isAdmin };
		if (serverViewer) {
			return {
				signedIn: serverViewer.user !== null,
				isAdmin: serverViewer.rights.includes('admin')
			};
		}
		return null;
	});
	const known = $derived(shown !== null);
	const signedIn = $derived(shown?.signedIn ?? false);
	const isAdmin = $derived(shown?.isAdmin ?? false);

	/** On-site tools only: the header is for moving around this site. */
	const tools = PROJECTS.filter(
		(project) => project.kind === 'tool' && project.href.startsWith('/')
	);

	let menuOpen = $state(false);
	let toolsOpen = $state(false);
	let toolsMenu = $state<HTMLElement>();
	// Sticky toolbars further down the page stick below the header, not under it.
	let headerHeight = $state(0);
	let scrolled = $state(false);
	$effect(() => {
		document.documentElement.style.setProperty('--site-header', `${headerHeight}px`);
	});

	/** Beside the tools: everything else the site has. */
	const more = SITE_PAGES.filter((item) => item.menu);
	/** The few of them that fit into the tablet's top bar. */
	const secondary = more.filter((item) => ['/docs', '/about'].includes(item.href));
	let mod = $state('Ctrl');

	const active = (href: string) => isUnder(page.url.pathname, href);
	const toolActive = $derived(tools.some((tool) => active(tool.href)));
	const rm = () =>
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	onMount(() => {
		mod = modKey();
		// Prerendered pages carry no viewer with their data: ask once in the browser.
		if (!serverViewer) void viewer.ensure();
		const onScroll = () => (scrolled = window.scrollY > 8);
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => window.removeEventListener('scroll', onScroll);
	});
	// Coming back from a sign-in or sign-out flow changes the session cookie.
	afterNavigate(({ from }) => {
		if (from && AUTH_FLOW.test(from.url.pathname)) void viewer.refresh();
	});

	$effect(() => {
		page.url.pathname;
		menuOpen = false;
		toolsOpen = false;
	});

	function closeOnOutside(event: PointerEvent) {
		if (toolsOpen && toolsMenu && !toolsMenu.contains(event.target as Node)) toolsOpen = false;
	}
</script>

<svelte:window
	onkeydown={(event) => {
		if (event.key === 'Escape') {
			menuOpen = false;
			toolsOpen = false;
		}
	}}
	onpointerdown={closeOnOutside}
/>

{#snippet toolRow(tool: (typeof tools)[number], compact: boolean)}
	{const text = $derived(tool.text[contentLang(localeState.value)])}
	<a
		href={tool.href}
		class="tool-row"
		class:is-active={active(tool.href)}
		aria-current={active(tool.href) ? 'page' : undefined}
	>
		{#if tool.image}
			<LoadingImage
				src={tool.image}
				alt=""
				width="36"
				height="36"
				class="size-9 shrink-0 rounded-full object-cover"
			/>
		{:else if tool.icon}
			{const Icon = $derived(tool.icon)}
			<span
				class="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--bg-2)] text-[var(--accent)]"
			>
				<Icon class="size-5" aria-hidden="true" />
			</span>
		{/if}
		<span class="min-w-0">
			<span class="flex items-center gap-1 text-sm font-bold text-[var(--strong)]">
				{text.name}
				{#if tool.requiresLogin}
					<IconLock class="size-3 text-[var(--muted)]" role="img" aria-label={m.uiNeedsLogin()} />
				{/if}
			</span>
			{#if !compact}
				<span class="block truncate text-xs text-[var(--muted)]">{text.tagline}</span>
			{/if}
		</span>
	</a>
{/snippet}

{#key localeState.value}
	{#if menuOpen}
		<button
			transition:fade={{ duration: rm() ? 0 : 150 }}
			class="fixed inset-0 z-[44] cursor-default bg-[var(--bg)]/70 backdrop-blur-sm md:hidden"
			aria-label={m.navClose()}
			onclick={() => (menuOpen = false)}
		></button>
	{/if}
	<header
		bind:offsetHeight={headerHeight}
		class="site-header sticky top-0 z-[45] border-b border-[var(--line)] bg-[var(--bg-glass)] backdrop-blur-xl"
		class:scrolled
	>
		<div
			class="mx-auto flex max-w-6xl items-center gap-1 px-4 sm:px-6 {prefs.telegram
				? 'py-1.5'
				: 'py-2.5'}"
		>
			<a
				href="/"
				class="mr-3 flex min-w-0 items-center gap-2.5 font-extrabold text-[var(--strong)] lg:hidden"
			>
				<LoadingImage
					src="/img/channels/MilitaerNews.webp"
					alt=""
					width="32"
					height="32"
					class="size-8 shrink-0 rounded-full shadow-sm ring-2 ring-[var(--accent)]/30"
				/>
				<!-- Long menu words need the room on a small tablet. -->
				<span class="truncate text-sm sm:text-base md:max-[56rem]:sr-only">MilitärNews</span>
			</a>

			<nav class="hidden items-center gap-0.5 md:flex lg:hidden" aria-label={m.navMenu()}>
				<div class="relative" bind:this={toolsMenu}>
					<button
						type="button"
						class="nav-link"
						class:is-active={toolActive}
						aria-expanded={toolsOpen}
						aria-controls="tools-menu"
						onclick={() => (toolsOpen = !toolsOpen)}
					>
						{m.navTools()}
						<IconChevronDown
							class="size-4 transition-transform {toolsOpen ? 'rotate-180' : ''}"
							aria-hidden="true"
						/>
					</button>
					{#if toolsOpen}
						<div
							id="tools-menu"
							transition:fly={{ y: -8, duration: rm() ? 0 : 180, easing: cubicOut }}
							class="absolute top-full left-0 mt-2 grid w-[34rem] grid-cols-2 gap-1 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-2 shadow-2xl"
						>
							{#each tools as tool (tool.id)}
								{@render toolRow(tool, false)}
							{/each}
						</div>
					{/if}
				</div>
				{#each secondary as link (link.href)}
					<a
						href={link.href}
						class="nav-link"
						class:is-active={active(link.href)}
						aria-current={active(link.href) ? 'page' : undefined}
					>
						{link.label()}
					</a>
				{/each}
			</nav>

			<button
				type="button"
				class="search-field"
				aria-keyshortcuts="Control+K Meta+K"
				aria-haspopup="dialog"
				onclick={() => openPalette()}
			>
				<IconSearch class="size-4 shrink-0" aria-hidden="true" />
				<span class="hidden truncate lg:inline">{m.cmdPalettePlaceholder()}</span>
				<span class="truncate lg:hidden">{m.cmdSearchShort()}</span>
				<kbd aria-hidden="true">{mod} K</kbd>
			</button>

			<div class="ml-auto flex shrink-0 items-center gap-1.5">
				<span role="status">
					{#if online.current === false}
						<!-- Outside the app on purpose: it opens even when nothing else does. -->
						<a
							href="/offline.html"
							data-sveltekit-reload
							class="lost-note"
							title={m.connSaved()}
							aria-label="{m.connOffline()}: {m.connSaved()}"
							transition:fade={{ duration: rm() ? 0 : 150 }}
						>
							<IconWifiOff class="size-4 shrink-0" aria-hidden="true" />
							<span class="hidden sm:inline">{m.connOffline()}</span>
						</a>
					{/if}
				</span>
				<button
					type="button"
					class="icon-button grid md:hidden"
					aria-label={m.cmdPalette()}
					aria-haspopup="dialog"
					onclick={() => {
						menuOpen = false;
						openPalette();
					}}
				>
					<IconSearch class="size-4" aria-hidden="true" />
				</button>
				{#if signedIn}
					<a
						href="/profile"
						class="icon-button grid"
						class:is-active={active('/profile')}
						title={m.navProfile()}
						aria-label={m.navProfile()}
					>
						<IconUser class="size-4" aria-hidden="true" />
					</a>
				{/if}
				{#if isAdmin}
					<a
						href="/admin"
						class="icon-button hidden sm:grid"
						class:is-active={active('/admin')}
						title={m.navAdmin()}
						aria-label={m.navAdmin()}
					>
						<IconShield class="size-4" aria-hidden="true" />
					</a>
				{/if}
				<a
					href="/settings"
					class="icon-button hidden sm:grid"
					class:is-active={active('/settings')}
					title={m.navSettings()}
					aria-label={m.navSettings()}
				>
					<IconSettings class="size-4" aria-hidden="true" />
				</a>
				{#if !known}
					<!-- The sign-in state is still being read: reserve the button's space
					     instead of flashing the signed-out one. -->
					<span
						class="inline-block h-7 w-[4.75rem] animate-pulse rounded-full bg-[var(--line)] motion-reduce:animate-none"
						aria-hidden="true"
					></span>
				{:else if !signedIn}
					<a
						href="/login"
						class="flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-[var(--accent-ink)] transition hover:brightness-110"
					>
						<IconUser class="size-4" aria-hidden="true" />
						{m.navLogin()}
					</a>
				{/if}
				<button
					class="icon-button grid md:hidden"
					type="button"
					aria-label={menuOpen ? m.navClose() : m.navMenu()}
					aria-expanded={menuOpen}
					aria-controls="mobile-menu"
					onclick={() => (menuOpen = !menuOpen)}
				>
					{#if menuOpen}
						<IconX class="size-4" aria-hidden="true" />
					{:else}
						<IconMenu class="size-4" aria-hidden="true" />
					{/if}
				</button>
			</div>
		</div>

		{#if menuOpen}
			<nav
				id="mobile-menu"
				aria-label={m.navMenu()}
				transition:fly={{ y: -12, duration: rm() ? 0 : 220, easing: cubicOut }}
				class="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-[var(--line)] bg-[var(--bg-glass)] px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl backdrop-blur-xl md:hidden"
			>
				<p class="px-1 text-xs font-bold tracking-widest text-[var(--muted)] uppercase">
					{m.navTools()}
				</p>
				<div class="mt-2 grid gap-1 sm:grid-cols-2">
					{#each tools as tool, i (tool.id)}
						<div class="menu-in" style:--i={i}>{@render toolRow(tool, false)}</div>
					{/each}
				</div>
				<p
					class="mt-3 border-t border-[var(--line)] px-1 pt-3 text-xs font-bold tracking-widest text-[var(--muted)] uppercase"
				>
					{m.navMore()}
				</p>
				<div class="mt-2 grid grid-cols-2 gap-2">
					{#each more as link, i (link.href)}
						{const Icon = $derived(link.icon)}
						<a
							href={link.href}
							class={['sheet-link menu-in', active(link.href) && 'is-active']}
							aria-current={active(link.href) ? 'page' : undefined}
							style:--i={tools.length + i / 2}
						>
							<Icon class="size-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
							<span class="min-w-0 flex-1 truncate">{(link.menuLabel ?? link.label)()}</span>
							{#if link.href === '/changelog' && whatsNew.fresh}
								<span class="menu-dot" role="img" aria-label={m.navWhatsNew()}></span>
							{/if}
						</a>
					{/each}
					{#if isAdmin}
						<a href="/admin" class={['sheet-link', active('/admin') && 'is-active']}>
							<IconShield class="size-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
							<span class="min-w-0 flex-1 truncate">{m.navAdmin()}</span>
						</a>
					{/if}
					<a
						href={signedIn ? '/profile' : '/login'}
						class="col-span-2 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-3 text-sm font-bold text-[var(--accent-ink)]"
					>
						<IconUser class="size-4" aria-hidden="true" />
						{signedIn ? m.navProfile() : m.navLogin()}
					</a>
				</div>
			</nav>
		{/if}
	</header>
{/key}

<style>
	.nav-link {
		white-space: nowrap;
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		border-radius: 999px;
		padding: 0.375rem 0.75rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink);
		transition:
			color 150ms ease,
			background-color 150ms ease;
	}
	.nav-link:hover,
	.nav-link.is-active {
		color: var(--accent);
	}
	.nav-link.is-active {
		background: var(--accent-soft);
	}
	.icon-button {
		position: relative;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--card);
		color: var(--muted);
		transition:
			color 150ms ease,
			border-color 150ms ease;
	}
	/* Fingers get the full 44px without a bigger circle. */
	.icon-button::after {
		content: '';
		position: absolute;
		inset: -0.25rem;
	}
	.icon-button:hover,
	.icon-button.is-active {
		border-color: var(--accent);
		color: var(--accent);
	}
	.lost-note {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		min-width: 2.25rem;
		height: 2.25rem;
		justify-content: center;
		border: 1px solid color-mix(in srgb, var(--color-warning) 55%, transparent);
		border-radius: 999px;
		padding-inline: 0.6rem;
		background: color-mix(in srgb, var(--color-warning) 14%, var(--card));
		color: var(--ink);
		font-size: 0.75rem;
		font-weight: 700;
		white-space: nowrap;
	}
	.lost-note::after {
		content: '';
		position: absolute;
		inset: -0.25rem;
	}
	.lost-note:hover {
		border-color: var(--color-warning);
	}
	.tool-row {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		border-radius: 0.75rem;
		padding: 0.5rem;
		transition: background-color 150ms ease;
	}
	.tool-row:hover,
	.tool-row.is-active {
		background: var(--accent-soft);
	}
	.sheet-link {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.6rem;
		border-radius: 0.75rem;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 0 0.75rem;
		font-size: 0.875rem;
		font-weight: 600;
	}
	.sheet-link.is-active {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.menu-dot {
		width: 0.5rem;
		height: 0.5rem;
		flex-shrink: 0;
		border-radius: 999px;
		background: var(--nm-c2);
	}
	/* The rows follow each other in, quickly enough to never be waited for. */
	@media (prefers-reduced-motion: no-preference) {
		.menu-in {
			animation: menu-in 260ms cubic-bezier(0.2, 1, 0.3, 1) both;
			animation-delay: calc(var(--i) * 18ms);
		}
	}
	@keyframes menu-in {
		from {
			opacity: 0;
			transform: translateY(-8px);
		}
	}
	.search-field {
		display: none;
		min-width: 0;
		height: 2.25rem;
		flex: 0 1 26rem;
		align-items: center;
		gap: 0.6rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--card);
		padding: 0 0.4rem 0 0.75rem;
		font-size: 0.875rem;
		color: var(--muted);
		text-align: left;
		cursor: pointer;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease,
			color 150ms ease;
	}
	.search-field:hover {
		border-color: var(--accent);
		color: var(--strong);
		box-shadow: 0 0 0 3px var(--ring);
	}
	.search-field kbd {
		margin-left: auto;
		flex-shrink: 0;
		border: 1px solid var(--line);
		border-bottom-width: 2px;
		border-radius: 0.4rem;
		background: var(--bg-2);
		padding: 0.05rem 0.4rem;
		font-family: inherit;
		font-size: 0.7rem;
		font-weight: 700;
		color: var(--muted);
	}
	@media (min-width: 48rem) {
		.search-field {
			display: flex;
		}
	}
	.site-header {
		transition:
			box-shadow 250ms ease,
			border-color 250ms ease;
	}
	.site-header.scrolled {
		box-shadow: 0 4px 24px color-mix(in srgb, var(--bg) 50%, transparent);
		border-bottom-color: color-mix(in srgb, var(--accent) 18%, var(--line));
	}
	@media (prefers-reduced-motion: reduce) {
		.nav-link,
		.icon-button,
		.search-field,
		.tool-row,
		.site-header {
			transition: none;
		}
	}
</style>
