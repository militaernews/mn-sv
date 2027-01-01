<script lang="ts">
	import LoadingImage from '#lib/LoadingImage.svelte';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { afterNavigate } from '$app/navigation';
	import { fade } from 'svelte/transition';
	import { online } from 'svelte/reactivity/window';
	import IconLock from '~icons/lucide/lock';
	import IconMenu from '~icons/lucide/menu';
	import IconSearch from '~icons/lucide/search';
	import IconSettings from '~icons/lucide/settings';
	import IconShield from '~icons/lucide/shield';
	import IconUser from '~icons/lucide/user-round';
	import IconWifiOff from '~icons/lucide/wifi-off';
	import IconX from '~icons/lucide/x';
	import { focusTrap } from './focusTrap.js';
	import { m } from './paraglide/messages.js';
	import { contentLang, localeState } from './locale.svelte.js';
	import { prefs } from './prefs.svelte.js';
	import { PROJECTS } from './projects.js';
	import { AUTH_FLOW, viewer, type ViewerPayload } from './viewer.svelte.js';
	import { isUnder, SITE_PAGES } from './sitePages.js';
	import { modKey } from './shortcuts.svelte.js';
	import { whatsNew } from './whatsNew.svelte.js';
	import { openPalette } from './CommandPalette.svelte';

	let { serverViewer = null }: { serverViewer?: ViewerPayload | null } = $props();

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

	const tools = PROJECTS.filter(
		(project) => project.kind === 'tool' && project.href.startsWith('/')
	);
	const menuLinks = $derived.by(() => {
		void localeState.value;
		return SITE_PAGES.filter((item) => item.menu).map((item) => ({
			href: item.href,
			icon: item.icon,
			label: (item.menuLabel ?? item.label)()
		}));
	});
	const copy = $derived.by(() => {
		void localeState.value;
		return {
			needsLogin: m.uiNeedsLogin(),
			close: m.navClose(),
			menu: m.navMenu(),
			searchPlaceholder: m.cmdPalettePlaceholder(),
			searchShort: m.cmdSearchShort(),
			saved: m.connSaved(),
			offline: m.connOffline(),
			palette: m.cmdPalette(),
			profile: m.navProfile(),
			admin: m.navAdmin(),
			settings: m.navSettings(),
			login: m.navLogin(),
			whatsNew: m.navWhatsNew(),
			tools: m.navTools(),
			more: m.navMore()
		};
	});

	let menuOpen = $state(false);
	let menuButton = $state<HTMLButtonElement>();
	let headerHeight = $state(0);
	let scrolled = $state(false);
	let mod = $state('Ctrl');

	const active = (href: string) => isUnder(page.url.pathname, href);
	const rm = () =>
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	$effect(() => {
		document.documentElement.style.setProperty('--site-header', `${headerHeight}px`);
	});

	onMount(() => {
		mod = modKey();
		if (!serverViewer) void viewer.ensure();
		const onScroll = () => (scrolled = window.scrollY > 8);
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => window.removeEventListener('scroll', onScroll);
	});

	afterNavigate(({ from }) => {
		if (from && AUTH_FLOW.test(from.url.pathname)) void viewer.refresh();
	});

	$effect(() => {
		page.url.pathname;
		menuOpen = false;
	});

	function closeMenu() {
		if (!menuOpen) return;
		menuOpen = false;
		queueMicrotask(() => menuButton?.focus());
	}
</script>

<svelte:window
	onkeydown={(event) => {
		if (event.key === 'Escape') closeMenu();
	}}
/>

{#snippet toolRow(tool: (typeof tools)[number])}
	{const text = $derived(tool.text[contentLang(localeState.value)])}
	<a
		href={tool.href}
		class={['tool-row', active(tool.href) && 'is-active']}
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
					<IconLock class="size-3 text-[var(--muted)]" role="img" aria-label={copy.needsLogin} />
				{/if}
			</span>
			<span class="block truncate text-xs text-[var(--muted)]">{text.tagline}</span>
		</span>
	</a>
{/snippet}

{#if menuOpen}
	<button
		type="button"
		transition:fade={{ duration: rm() ? 0 : 140 }}
		class="fixed inset-0 z-[44] cursor-default bg-[var(--bg)]/70 backdrop-blur-sm lg:hidden"
		aria-label={copy.close}
		onclick={closeMenu}
	></button>
{/if}
<header
	bind:offsetHeight={headerHeight}
	class={[
		'site-header sticky top-0 z-[45] border-b border-[var(--line)] bg-[var(--bg-glass)] backdrop-blur-xl',
		scrolled && 'scrolled'
	]}
>
	<div
		class="mx-auto flex max-w-[var(--page-max)] items-center gap-2 px-4 sm:px-6 {prefs.telegram
			? 'py-1.5'
			: 'py-2.5'}"
	>
		<a
			href="/"
			class="mr-1 flex min-h-11 min-w-0 items-center gap-2.5 font-extrabold text-[var(--strong)] lg:hidden"
		>
			<LoadingImage
				src="/img/channels/MilitaerNews.webp"
				alt=""
				width="32"
				height="32"
				class="size-8 shrink-0 rounded-full shadow-sm ring-2 ring-[var(--accent)]/30"
			/>
			<span class="truncate text-sm sm:text-base">MilitärNews</span>
		</a>

		<button
			type="button"
			class="search-field"
			aria-keyshortcuts="Control+K Meta+K"
			aria-haspopup="dialog"
			onclick={() => openPalette()}
		>
			<IconSearch class="size-4 shrink-0" aria-hidden="true" />
			<span class="hidden truncate lg:inline">{copy.searchPlaceholder}</span>
			<span class="truncate lg:hidden">{copy.searchShort}</span>
			<kbd aria-hidden="true">{mod} K</kbd>
		</button>

		<div class="ml-auto flex shrink-0 items-center gap-2">
			<span role="status">
				{#if online.current === false}
					<a
						href="/offline.html"
						data-sveltekit-reload
						class="lost-note"
						title={copy.saved}
						aria-label="{copy.offline}: {copy.saved}"
						transition:fade={{ duration: rm() ? 0 : 140 }}
					>
						<IconWifiOff class="size-4 shrink-0" aria-hidden="true" />
						<span class="hidden sm:inline">{copy.offline}</span>
					</a>
				{/if}
			</span>
			<button
				type="button"
				class="icon-button grid md:hidden"
				aria-label={copy.palette}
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
					class={['icon-button grid', active('/profile') && 'is-active']}
					aria-current={active('/profile') ? 'page' : undefined}
					title={copy.profile}
					aria-label={copy.profile}
				>
					<IconUser class="size-4" aria-hidden="true" />
				</a>
			{/if}
			{#if isAdmin}
				<a
					href="/admin"
					class={['icon-button hidden sm:grid', active('/admin') && 'is-active']}
					aria-current={active('/admin') ? 'page' : undefined}
					title={copy.admin}
					aria-label={copy.admin}
				>
					<IconShield class="size-4" aria-hidden="true" />
				</a>
			{/if}
			<a
				href="/settings"
				class={['icon-button hidden sm:grid', active('/settings') && 'is-active']}
				aria-current={active('/settings') ? 'page' : undefined}
				title={copy.settings}
				aria-label={copy.settings}
			>
				<IconSettings class="size-4" aria-hidden="true" />
			</a>
			{#if !known}
				<span
					class="inline-block h-7 w-[4.75rem] animate-pulse rounded-full bg-[var(--line)] motion-reduce:animate-none"
					aria-hidden="true"
				></span>
			{:else if !signedIn}
				<a
					href="/login"
					class="login-link flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-[var(--accent-ink)] transition hover:brightness-110"
				>
					<IconUser class="size-4" aria-hidden="true" />
					<span class="max-[22rem]:sr-only">{copy.login}</span>
				</a>
			{/if}
			<button
				bind:this={menuButton}
				class="icon-button grid lg:hidden"
				type="button"
				aria-label={menuOpen ? copy.close : copy.menu}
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
			aria-label={copy.menu}
			use:focusTrap
			transition:fade={{ duration: rm() ? 0 : 150 }}
			class="absolute inset-x-0 top-full max-h-[calc(100dvh-var(--site-header))] overflow-y-auto border-b border-[var(--line)] bg-[var(--bg-glass)] px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl backdrop-blur-xl lg:hidden"
		>
			<p class="px-1 text-xs font-bold tracking-widest text-[var(--muted)] uppercase">
				{copy.tools}
			</p>
			<div class="mt-2 grid gap-1 sm:grid-cols-2">
				{#each tools as tool, i (tool.id)}
					<div class="menu-in" style:--i={i}>{@render toolRow(tool)}</div>
				{/each}
			</div>
			<p
				class="mt-3 border-t border-[var(--line)] px-1 pt-3 text-xs font-bold tracking-widest text-[var(--muted)] uppercase"
			>
				{copy.more}
			</p>
			<div class="mt-2 grid grid-cols-2 gap-2">
				{#each menuLinks as link, i (link.href)}
					{const Icon = $derived(link.icon)}
					<a
						href={link.href}
						class={['sheet-link menu-in', active(link.href) && 'is-active']}
						aria-current={active(link.href) ? 'page' : undefined}
						style:--i={tools.length + i / 2}
					>
						<Icon class="size-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
						<span class="min-w-0 flex-1 truncate">{link.label}</span>
						{#if link.href === '/changelog' && whatsNew.fresh}
							<span class="menu-dot" role="img" aria-label={copy.whatsNew}></span>
						{/if}
					</a>
				{/each}
				{#if isAdmin}
					<a href="/admin" class={['sheet-link', active('/admin') && 'is-active']}>
						<IconShield class="size-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
						<span class="min-w-0 flex-1 truncate">{copy.admin}</span>
					</a>
				{/if}
				<a
					href={signedIn ? '/profile' : '/login'}
					class="col-span-2 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-3 text-sm font-bold text-[var(--accent-ink)]"
				>
					<IconUser class="size-4" aria-hidden="true" />
					{signedIn ? copy.profile : copy.login}
				</a>
			</div>
		</nav>
	{/if}
</header>

<style>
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
	.login-link {
		position: relative;
		min-height: 2.25rem;
	}
	.login-link::after {
		content: '';
		position: absolute;
		inset: -0.25rem -0.1rem;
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
	@media (prefers-reduced-motion: no-preference) {
		.menu-in {
			animation: menu-in 260ms cubic-bezier(0.2, 1, 0.3, 1) both;
			animation-delay: calc(var(--i) * 16ms);
		}
	}
	@keyframes menu-in {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
	.search-field {
		display: none;
		min-width: 0;
		min-height: 2.5rem;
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
	@media (any-pointer: coarse) {
		.search-field {
			min-height: 2.75rem;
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
		.icon-button,
		.tool-row,
		.search-field,
		.site-header {
			transition: none;
		}
	}
</style>
