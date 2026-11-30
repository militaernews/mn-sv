<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import IconMenu from '~icons/lucide/menu';
	import IconShield from '~icons/lucide/shield';
	import IconX from '~icons/lucide/x';
	import IconUser from '~icons/lucide/user-round';
	import { m } from './paraglide/messages.js';
	import { localeState } from './locale.svelte.js';
	import { prefs } from './prefs.svelte.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	let menuOpen = $state(false);
	let progress = $state(0);
	let signedIn = $state(false);
	let isAdmin = $state(false);

	const links = $derived([
		{ href: '/', label: s('navHome') },
		{ href: '/#tools', label: s('navTools') },
		{ href: '/about', label: s('navAbout') },
		{ href: '/newsmix', label: 'Newsmix' },
		{ href: '/viz', label: 'Viz' },
		{ href: '/geo', label: 'Geo' },
		{ href: '/chart', label: 'Chart' }
	]);

	const active = (href: string) => {
		if (href.includes('#')) return false;
		return href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
	};

	onMount(() => {
		fetch('/api/me')
			.then((response) => response.json())
			.then((data: { user: unknown; role?: string }) => {
				signedIn = Boolean(data.user);
				isAdmin = data.role === 'admin';
			})
			.catch(() => (signedIn = false));
		const update = () => {
			const max = document.documentElement.scrollHeight - window.innerHeight;
			progress = max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0;
		};
		update();
		window.addEventListener('scroll', update, { passive: true });
		window.addEventListener('resize', update, { passive: true });
		return () => {
			window.removeEventListener('scroll', update);
			window.removeEventListener('resize', update);
		};
	});

	$effect(() => {
		page.url.pathname;
		menuOpen = false;
	});

	const linkClass = (href: string) =>
		`rounded-full px-3 py-1.5 transition-colors hover:text-[var(--accent)] ${
			active(href) ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : ''
		}`;
</script>

<svelte:window
	onkeydown={(event) => {
		if (event.key === 'Escape') menuOpen = false;
	}}
/>

{#key localeState.value}
	{#if menuOpen}
		<button
			class="fixed inset-0 z-10 cursor-default bg-[var(--bg)]/70 backdrop-blur-sm md:hidden"
			aria-label={s('navClose')}
			onclick={() => (menuOpen = false)}
		></button>
	{/if}
	<header
		class="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--bg-glass)] backdrop-blur-xl"
	>
		<div
			class="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5 sm:px-6"
			class:py-2={prefs.telegram}
		>
			<a
				href="/"
				class="mr-auto flex items-center gap-2.5 font-extrabold text-[var(--strong)]"
				onclick={() => (menuOpen = false)}
			>
				<img
					src="/img/channels/MilitaerNews.webp"
					alt=""
					width="32"
					height="32"
					class="size-8 rounded-full shadow-sm ring-2 ring-[var(--accent)]/30"
				/>
				<span class="text-sm sm:text-base">MilitärNews</span>
			</a>

			<nav class="hidden items-center text-sm font-semibold md:flex" aria-label={s('navMenu')}>
				{#each links as link (link.href)}
					<a href={link.href} class={linkClass(link.href)}>{link.label}</a>
				{/each}
				{#if isAdmin}
					<span class="mx-1 h-5 w-px bg-[var(--line)]" aria-hidden="true"></span>
					<details class="dropdown dropdown-end">
						<summary
							class="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-bold text-[var(--accent)]"
						>
							<IconShield class="size-4" aria-hidden="true" />
							{s('navAdmin')}
						</summary>
						<ul
							class="dropdown-content menu z-30 mt-2 w-52 rounded-xl border border-[var(--line)] bg-[var(--card)] p-2 shadow-xl"
						>
							<li><a href="/admin">{s('adminTitle')}</a></li>
							<li><a href="/newsmix/pending">{s('adminPending')}</a></li>
							<li><a href="/newsmix/submissions">{s('adminSubmissions')}</a></li>
						</ul>
					</details>
				{/if}
			</nav>

			<div class="flex items-center gap-1">
				{#if signedIn}
					<a
						href="/profile"
						class="hidden size-8 place-items-center rounded-full border border-[var(--line)] bg-[var(--card)] text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] sm:grid"
						title={s('profileTitle')}
						aria-label={s('profileTitle')}
					>
						<IconUser class="size-4" aria-hidden="true" />
					</a>
				{:else}
					<a
						href="/login"
						class="hidden items-center gap-1.5 rounded-full border border-[var(--accent)] px-3 py-1.5 text-xs font-bold text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)] sm:flex"
						title={s('navLogin')}
					>
						<IconUser class="size-4" aria-hidden="true" />
						{s('navLogin')}
					</a>
				{/if}
				<button
					class="grid size-8 place-items-center rounded-full border border-[var(--line)] bg-[var(--card)] text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] md:hidden"
					type="button"
					aria-label={menuOpen ? s('navClose') : s('navMenu')}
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
				aria-label={s('navMenu')}
				class="absolute inset-x-0 top-full border-b border-[var(--line)] bg-[var(--bg-glass)] px-4 pt-2 pb-4 shadow-xl backdrop-blur-xl md:hidden"
			>
				<div class="grid grid-cols-2 gap-2">
					{#each links as link (link.href)}
						<a
							href={link.href}
							onclick={() => (menuOpen = false)}
							class="rounded-xl border bg-[var(--card)] px-3 py-2.5 text-sm font-semibold transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
							class:border-[var(--line)]={!active(link.href)}
							class:border-[var(--accent)]={active(link.href)}
							class:text-[var(--accent)]={active(link.href)}
						>
							{link.label}
						</a>
					{/each}
					{#if isAdmin}
						<div class="col-span-2 mt-1 border-t border-[var(--line)] pt-3">
							<p class="mb-2 text-xs font-bold tracking-widest text-[var(--accent)] uppercase">
								{s('navAdmin')}
							</p>
							<div class="grid grid-cols-2 gap-2">
								<a
									href="/admin"
									onclick={() => (menuOpen = false)}
									class="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm font-semibold"
								>
									{s('adminTitle')}
								</a>
								<a
									href="/newsmix/pending"
									onclick={() => (menuOpen = false)}
									class="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm font-semibold"
								>
									{s('adminPending')}
								</a>
								<a
									href="/newsmix/submissions"
									onclick={() => (menuOpen = false)}
									class="col-span-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm font-semibold"
								>
									{s('adminSubmissions')}
								</a>
							</div>
						</div>
					{/if}
					<a
						href={signedIn ? '/profile' : '/login'}
						onclick={() => (menuOpen = false)}
						class="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-[var(--accent)] px-3 py-2.5 text-sm font-bold text-[var(--accent)]"
					>
						<IconUser class="size-4" aria-hidden="true" />
						{signedIn ? s('profileTitle') : s('navLogin')}
					</a>
				</div>
			</nav>
		{/if}

		<div class="absolute inset-x-0 bottom-0 h-0.5" aria-hidden="true">
			<div
				class="h-full bg-[var(--accent)] transition-[width] duration-150 ease-out"
				style:width={`${progress}%`}
			></div>
		</div>
	</header>
{/key}
