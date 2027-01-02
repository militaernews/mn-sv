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
	import UserAvatar from './UserAvatar.svelte';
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
	const user = $derived.by(() => {
		if (viewer.loaded) return viewer.user;
		return serverViewer?.user ?? null;
	});
	const avatarFallback = $derived(
		user?.provider === 'telegram' && user.sub
			? `/api/me/avatar?u=${encodeURIComponent(user.sub)}`
			: null
	);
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
	const iconButton =
		"icon-button relative size-9 place-items-center rounded-full border bg-card transition-[color,border-color] duration-150 after:absolute after:inset-[-0.25rem] after:content-[''] motion-reduce:transition-none";
	const iconTone = (on: boolean) =>
		on
			? 'border-accent text-accent'
			: 'border-line text-muted hover:border-accent hover:text-accent';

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
		class={[
			'flex items-center gap-3 rounded-xl p-2 transition-[background-color] duration-150 motion-reduce:transition-none',
			active(tool.href) ? 'bg-accent-soft' : 'hover:bg-accent-soft'
		]}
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
			<span class="grid size-9 shrink-0 place-items-center rounded-full bg-page-2 text-accent">
				<Icon class="size-5" aria-hidden="true" />
			</span>
		{/if}
		<span class="min-w-0">
			<span class="flex items-center gap-1 text-sm font-bold text-strong">
				{text.name}
				{#if tool.requiresLogin}
					<IconLock class="size-3 text-muted" role="img" aria-label={copy.needsLogin} />
				{/if}
			</span>
			<span class="block truncate text-xs text-muted">{text.tagline}</span>
		</span>
	</a>
{/snippet}

{#if menuOpen}
	<button
		type="button"
		transition:fade={{ duration: rm() ? 0 : 140 }}
		class="fixed inset-0 z-[44] cursor-default bg-page/70 backdrop-blur-sm lg:hidden"
		aria-label={copy.close}
		onclick={closeMenu}
	></button>
{/if}
<header
	bind:offsetHeight={headerHeight}
	class={[
		'site-header sticky top-0 z-[45] border-b bg-glass backdrop-blur-xl transition-[box-shadow,border-color] duration-[250ms] motion-reduce:transition-none',
		scrolled
			? '[border-bottom-color:color-mix(in_srgb,var(--accent)_18%,var(--line))] shadow-[0_4px_24px_color-mix(in_srgb,var(--bg)_50%,transparent)]'
			: 'border-line'
	]}
>
	<div
		class="mx-auto flex max-w-[var(--page-max)] items-center gap-2 px-4 sm:px-6 {prefs.telegram
			? 'py-1.5'
			: 'py-2.5'}"
	>
		<a
			href="/"
			class="mr-1 flex min-h-11 min-w-0 items-center gap-2.5 font-extrabold text-strong lg:hidden"
		>
			<LoadingImage
				src="/img/channels/MilitaerNews.webp"
				alt=""
				width="32"
				height="32"
				loading="eager"
				fetchpriority="high"
				class="size-8 shrink-0 rounded-full shadow-sm ring-2 ring-accent/30"
			/>
			<span class="truncate text-sm sm:text-base">MilitärNews</span>
		</a>

		<button
			type="button"
			class="hidden min-h-10 min-w-0 flex-[0_1_26rem] cursor-pointer items-center gap-[0.6rem] rounded-xl border border-line bg-card py-0 pr-[0.4rem] pl-3 text-left text-sm text-muted transition-[border-color,box-shadow,color] duration-150 hover:border-accent hover:text-strong hover:shadow-[0_0_0_3px_var(--ring)] motion-reduce:transition-none md:flex [@media(any-pointer:coarse)]:min-h-11"
			aria-keyshortcuts="Control+K Meta+K"
			aria-haspopup="dialog"
			onclick={() => openPalette()}
		>
			<IconSearch class="size-4 shrink-0" aria-hidden="true" />
			<span class="hidden truncate lg:inline">{copy.searchPlaceholder}</span>
			<span class="truncate lg:hidden">{copy.searchShort}</span>
			<kbd
				aria-hidden="true"
				class="ml-auto shrink-0 rounded-[0.4rem] border border-line border-b-2 bg-page-2 px-[0.4rem] py-[0.05rem] [font-family:inherit] text-[0.7rem] font-bold text-muted"
				>{mod} K</kbd
			>
		</button>

		<div class="ml-auto flex shrink-0 items-center gap-2">
			<span role="status">
				{#if online.current === false}
					<a
						href="/offline.html"
						data-sveltekit-reload
						class="relative flex h-9 min-w-9 items-center justify-center gap-[0.4rem] rounded-full border border-[color-mix(in_srgb,var(--color-warning)_55%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_14%,var(--card))] px-[0.6rem] text-xs font-bold whitespace-nowrap text-ink after:absolute after:inset-[-0.25rem] after:content-[''] hover:border-[var(--color-warning)]"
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
				class={[iconButton, 'grid md:hidden', iconTone(false)]}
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
					class={[iconButton, 'grid', iconTone(active('/profile'))]}
					aria-current={active('/profile') ? 'page' : undefined}
					title={copy.profile}
					aria-label={copy.profile}
				>
					<UserAvatar
						name={user?.name ?? ''}
						picture={user?.picture ?? null}
						fallback={avatarFallback}
					/>
				</a>
			{/if}
			{#if isAdmin}
				<a
					href="/admin"
					class={[iconButton, 'hidden sm:grid', iconTone(active('/admin'))]}
					aria-current={active('/admin') ? 'page' : undefined}
					title={copy.admin}
					aria-label={copy.admin}
				>
					<IconShield class="size-4" aria-hidden="true" />
				</a>
			{/if}
			<a
				href="/settings"
				class={[iconButton, 'hidden sm:grid', iconTone(active('/settings'))]}
				aria-current={active('/settings') ? 'page' : undefined}
				title={copy.settings}
				aria-label={copy.settings}
			>
				<IconSettings class="size-4" aria-hidden="true" />
			</a>
			{#if !known}
				<span
					class="inline-block h-7 w-[4.75rem] animate-pulse rounded-full bg-line motion-reduce:animate-none"
					aria-hidden="true"
				></span>
			{:else if !signedIn}
				<a
					href="/login"
					class="relative flex min-h-9 items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-xs font-bold text-accent-ink transition after:absolute after:inset-[-0.25rem_-0.1rem] after:content-[''] hover:brightness-110"
				>
					<IconUser class="size-4" aria-hidden="true" />
					<span class="max-[22rem]:sr-only">{copy.login}</span>
				</a>
			{/if}
			<button
				bind:this={menuButton}
				class={[iconButton, 'grid lg:hidden', iconTone(false)]}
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
			class="absolute inset-x-0 top-full max-h-[calc(100dvh-var(--site-header))] overflow-y-auto border-b border-line bg-glass px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl backdrop-blur-xl lg:hidden"
		>
			<p class="px-1 text-xs font-bold tracking-widest text-muted uppercase">
				{copy.tools}
			</p>
			<div class="mt-2 grid gap-1 sm:grid-cols-2">
				{#each tools as tool, i (tool.id)}
					<div
						class="motion-safe:animate-[menu-in_260ms_cubic-bezier(0.2,1,0.3,1)_calc(var(--i)*16ms)_both]"
						style:--i={i}
					>
						{@render toolRow(tool)}
					</div>
				{/each}
			</div>
			<p
				class="mt-3 border-t border-line px-1 pt-3 text-xs font-bold tracking-widest text-muted uppercase"
			>
				{copy.more}
			</p>
			<div class="mt-2 grid grid-cols-2 gap-2">
				{#each menuLinks as link, i (link.href)}
					{const Icon = $derived(link.icon)}
					<a
						href={link.href}
						class={[
							'sheet-link flex min-h-11 items-center gap-[0.6rem] rounded-xl border bg-card px-3 text-sm font-semibold motion-safe:animate-[menu-in_260ms_cubic-bezier(0.2,1,0.3,1)_calc(var(--i)*16ms)_both]',
							active(link.href) ? 'border-accent bg-accent-soft' : 'border-line'
						]}
						aria-current={active(link.href) ? 'page' : undefined}
						style:--i={tools.length + i / 2}
					>
						<Icon class="size-4 shrink-0 text-accent" aria-hidden="true" />
						<span class="min-w-0 flex-1 truncate">{link.label}</span>
						{#if link.href === '/changelog' && whatsNew.fresh}
							<span
								class="size-2 shrink-0 rounded-full bg-[var(--nm-c2)]"
								role="img"
								aria-label={copy.whatsNew}
							></span>
						{/if}
					</a>
				{/each}
				{#if isAdmin}
					<a
						href="/admin"
						class={[
							'sheet-link flex min-h-11 items-center gap-[0.6rem] rounded-xl border bg-card px-3 text-sm font-semibold',
							active('/admin') ? 'border-accent bg-accent-soft' : 'border-line'
						]}
					>
						<IconShield class="size-4 shrink-0 text-accent" aria-hidden="true" />
						<span class="min-w-0 flex-1 truncate">{copy.admin}</span>
					</a>
				{/if}
				<a
					href={signedIn ? '/profile' : '/login'}
					class="col-span-2 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-3 text-sm font-bold text-accent-ink"
				>
					<IconUser class="size-4" aria-hidden="true" />
					{signedIn ? copy.profile : copy.login}
				</a>
			</div>
		</nav>
	{/if}
</header>

<style>
	@keyframes -global-menu-in {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
</style>
