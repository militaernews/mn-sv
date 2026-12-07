<script lang="ts">
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconBookOpen from '~icons/lucide/book-open';
	import IconSearch from '~icons/lucide/search';
	import IconX from '~icons/lucide/x';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import IconShuffle from '~icons/lucide/shuffle';
	import IconStar from '~icons/lucide/star';
	import DocIcon from './DocIcon.svelte';
	import LoadingImage from './LoadingImage.svelte';
	import SeoHead from './SeoHead.svelte';
	import SiteFooter from './SiteFooter.svelte';
	import { goto } from '$app/navigation';
	import { building } from '$app/env';
	import { page } from '$app/state';
	import { reveal } from './reveal.js';
	import { groupDocs, type DocMeta, type DocSectionId } from './docsMeta.js';
	import { docLogo } from './docLogo.js';
	import { localeState } from './locale.svelte.js';
	import { m } from './paraglide/messages.js';
	import { recentDocs } from './recentDocs.svelte.js';
	import { docFavorites } from './docFavorites.svelte.js';
	import { recentSearches } from './recentSearches.svelte.js';
	import { openHref } from './navigate.js';
	import { highlight } from './highlight.js';
	import { onMount } from 'svelte';

	let { nav }: { nav: DocMeta[] } = $props();

	// Search params are unavailable while prerendering the page to a static file.
	const initialParams = building ? new URLSearchParams() : page.url.searchParams;
	let q = $state(initialParams.get('q') ?? '');
	const initialSection = initialParams.get('section') ?? 'all';
	let section = $state<'all' | DocSectionId | 'favorites'>(
		initialSection === 'start' ||
			initialSection === 'tools' ||
			initialSection === 'bots' ||
			initialSection === 'developers' ||
			initialSection === 'help' ||
			initialSection === 'favorites'
			? initialSection
			: 'all'
	);
	let copied = $state(false);
	let searchInput = $state<HTMLInputElement | null>(null);

	function onWindowKeydown(e: KeyboardEvent) {
		if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
		const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
		if (
			tag === 'input' ||
			tag === 'textarea' ||
			tag === 'select' ||
			(e.target as HTMLElement | null)?.isContentEditable
		)
			return;
		e.preventDefault();
		searchInput?.focus();
	}
	async function copyLink() {
		try {
			await navigator.clipboard.writeText(window.location.href);
			copied = true;
			setTimeout(() => (copied = false), 1800);
		} catch {}
	}
	const lang = $derived(localeState.value);
	const groups = $derived(groupDocs(nav));
	onMount(() => {
		recentDocs.ensureLoaded();
		docFavorites.ensureLoaded();
		recentSearches.ensureLoaded();
	});
	const recentPages = $derived(
		recentDocs.ids
			.map((slug) => nav.find((p) => p.slug === slug))
			.filter((p): p is DocMeta => !!p)
			.slice(0, 4)
	);
	const favCount = $derived(docFavorites.count);
	const first = $derived(groups[0]?.docs[0]);
	const needle = $derived(q.trim().toLowerCase());
	const filtered = $derived(
		groups
			.map((g) => ({
				...g,
				docs: g.docs.filter((d) => {
					if (section === 'favorites' && !docFavorites.has(d.slug)) return false;
					if (section !== 'all' && section !== 'favorites' && g.id !== section) return false;
					if (!needle) return true;
					const t = d.text[lang];
					return t.name.toLowerCase().includes(needle) || t.summary.toLowerCase().includes(needle);
				})
			}))
			.filter((g) => g.docs.length > 0)
	);
	const firstMatch = $derived(filtered[0]?.docs[0] ?? null);
	/** Flat list in DOM order, for arrow-key selection in the search box. */
	const flat = $derived(filtered.flatMap((group) => group.docs));
	let activeIndex = $state(-1);

	$effect(() => {
		// A new query or filter starts the selection over.
		void q;
		void section;
		activeIndex = -1;
	});

	$effect(() => {
		const doc = flat[activeIndex];
		if (!doc) return;
		document.getElementById(`doc-${doc.slug}`)?.scrollIntoView({ block: 'nearest' });
	});

	function onSearchKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			q = '';
			activeIndex = -1;
			(e.currentTarget as HTMLInputElement).blur();
			return;
		}
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			if (!flat.length) return;
			e.preventDefault();
			const step = e.key === 'ArrowDown' ? 1 : -1;
			activeIndex = Math.min(Math.max(activeIndex + step, 0), flat.length - 1);
			return;
		}
		if (e.key === 'Enter') {
			const target = flat[activeIndex] ?? firstMatch;
			if (!q.trim() || !target) return;
			e.preventDefault();
			recentSearches.add('docs', q);
			void openHref(target.href);
		}
	}

	$effect(() => {
		const url = new URL(page.url.href);
		const nextQ = q.trim();
		if (nextQ) url.searchParams.set('q', nextQ);
		else url.searchParams.delete('q');
		if (section !== 'all') url.searchParams.set('section', section);
		else url.searchParams.delete('section');
		const next = url.pathname + url.search + url.hash;
		const current = page.url.pathname + page.url.search + page.url.hash;
		if (next !== current) goto(next, { replace: true });
	});

	const SECTION_TEXT: Record<DocSectionId, { title: () => string; text: () => string }> = {
		start: { title: m.docsSectionStart, text: m.docsSectionStartText },
		tools: { title: m.docsSectionTools, text: m.docsSectionToolsText },
		bots: { title: m.docsSectionBots, text: m.docsSectionBotsText },
		developers: { title: m.docsSectionDevelopers, text: m.docsSectionDevelopersText },
		help: { title: m.docsSectionHelp, text: m.docsSectionHelpText }
	};
</script>

<svelte:window onkeydown={onWindowKeydown} />

{#snippet hi(value: string)}
	{#each highlight(value, q) as seg, i (i)}{#if seg.hit}<mark class="hl">{seg.text}</mark
			>{:else}{seg.text}{/if}{/each}
{/snippet}

{#key localeState.value}
	<SeoHead title="{m.navDocs()} · MilitärNews" description={m.docsDescription()} path="/docs" />

	<main
		id="main"
		class="mx-auto w-full max-w-6xl px-4 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-10"
	>
		<header class="max-w-3xl" use:reveal={{ y: 20 }}>
			<p
				class="flex items-center gap-2 text-xs font-bold tracking-widest text-[var(--accent)] uppercase"
			>
				<IconBookOpen class="size-4" aria-hidden="true" />
				{m.navDocs()}
			</p>
			<h1 class="mt-3 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
				{m.docsTitle()}
			</h1>
			<p class="mt-3 text-lg leading-relaxed text-[var(--muted)]">{m.docsLead()}</p>
			{#if first}
				<a
					href={first.href}
					class="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-[var(--accent-ink)] transition hover:brightness-110"
				>
					{m.docsStartHere()}
					<span class="underline-offset-2">{first.text[lang].name}</span>
					<IconArrowRight class="size-4" aria-hidden="true" />
				</a>
			{/if}
		</header>

		<div class="mt-8 max-w-md" use:reveal={{ y: 12, delay: 40 }}>
			<div class="flex flex-wrap items-center gap-2">
				<label
					class="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 transition-colors focus-within:border-[var(--accent)]"
				>
					<IconSearch class="size-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
					<input
						bind:this={searchInput}
						bind:value={q}
						onkeydown={onSearchKeydown}
						aria-activedescendant={activeIndex >= 0
							? flat[activeIndex]
								? `doc-${flat[activeIndex].slug}`
								: undefined
							: undefined}
						type="search"
						placeholder={m.docsSearch()}
						class="w-full bg-transparent text-sm text-[var(--strong)] outline-none placeholder:text-[var(--muted)]"
					/>
					{#if !q}
						<kbd
							class="hidden shrink-0 rounded-md border border-[var(--line)] bg-[var(--bg-2)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--muted)] sm:inline-block"
							aria-hidden="true">/</kbd
						>
					{/if}
					{#if q}
						<span class="shrink-0 text-xs font-semibold text-[var(--muted)] tabular-nums"
							>{filtered.reduce((n, g) => n + g.docs.length, 0)}</span
						>
						<button
							type="button"
							class="grid size-7 shrink-0 place-items-center rounded-md text-[var(--muted)] transition hover:bg-[var(--bg-2)] hover:text-[var(--strong)]"
							aria-label={m.searchClear()}
							onclick={() => (q = '')}
						>
							<IconX class="size-4" />
						</button>
					{/if}
				</label>
				<button
					type="button"
					class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm font-semibold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
					onclick={() => {
						const pick = nav[Math.floor(Math.random() * nav.length)];
						if (pick) void openHref(`/docs/${pick.slug}`);
					}}
				>
					<IconShuffle class="size-4" aria-hidden="true" />
					{m.docsRandom()}
				</button>
				{#if section === 'favorites' && favCount > 0}
					<button
						type="button"
						class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm font-semibold text-[var(--muted)] transition hover:border-red-400 hover:text-red-500"
						onclick={() => {
							docFavorites.clear();
						}}
					>
						<IconX class="size-4" aria-hidden="true" />
						{m.toolsFavoritesClear()}
					</button>
				{/if}
				{#if q || section !== 'all'}
					<button
						type="button"
						class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm font-semibold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
						onclick={() => {
							q = '';
							section = 'all';
						}}
					>
						<IconX class="size-4" aria-hidden="true" />
						{m.searchClear()}
					</button>
					<button
						type="button"
						class="hidden min-h-11 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm font-semibold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] sm:inline-flex"
						onclick={copyLink}
					>
						{#if copied}
							<IconCheck class="size-4" aria-hidden="true" />
							{m.docsLinkCopied()}
						{:else}
							<IconCopy class="size-4" aria-hidden="true" />
							{m.docsCopyLink()}
						{/if}
					</button>
				{/if}
			</div>
			{#if recentSearches.list('docs').length && !q}
				<div
					class="mt-3 hidden flex-wrap items-center gap-1.5 sm:flex"
					role="group"
					aria-label={m.searchRecent()}
				>
					{#each recentSearches.list('docs') as term (term)}
						<button
							type="button"
							class="chip-in inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--card)] px-2.5 py-1 text-xs font-semibold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
							onclick={() => (q = term)}
						>
							<IconSearch class="size-3" aria-hidden="true" />
							{term}
						</button>
					{/each}
					<button
						type="button"
						class="grid size-6 place-items-center rounded-full text-[var(--muted)] transition hover:bg-[var(--bg-2)] hover:text-[var(--strong)]"
						aria-label={m.searchClear()}
						onclick={() => recentSearches.clear('docs')}
					>
						<IconX class="size-3.5" aria-hidden="true" />
					</button>
				</div>
			{/if}
			<div
				class="mt-4 flex [scrollbar-width:none] flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden"
				role="group"
				aria-label={m.toolsFilterLabel?.() ?? 'Filter'}
			>
				<button
					type="button"
					class="inline-flex items-center rounded-full border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 text-xs font-semibold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] aria-pressed:border-[var(--accent)] aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-[var(--accent)]"
					aria-pressed={section === 'all'}
					onclick={() => (section = 'all')}
				>
					{m.toolsFilterAll()}
				</button>
				<button
					type="button"
					class="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 text-xs font-semibold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] aria-pressed:border-[var(--accent)] aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-[var(--accent)]"
					aria-pressed={section === 'favorites'}
					onclick={() => (section = 'favorites')}
				>
					{m.toolsFavorites()} <span class="opacity-70">{favCount}</span>
				</button>
				{#each groups as g (g.id)}
					<button
						type="button"
						class="inline-flex items-center rounded-full border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 text-xs font-semibold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] aria-pressed:border-[var(--accent)] aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-[var(--accent)]"
						aria-pressed={section === g.id}
						onclick={() => (section = g.id)}
					>
						{SECTION_TEXT[g.id].title()}
					</button>
				{/each}
			</div>

			{#if recentPages.length > 0 && !q && section === 'all'}
				<div class="mt-6" use:reveal={{ y: 10, delay: 140 }}>
					<div class="mb-2 flex items-center justify-between gap-3">
						<p class="text-xs font-bold tracking-widest text-[var(--muted)] uppercase">
							{m.docsRecentTitle()}
						</p>
						<button
							type="button"
							class="text-xs font-semibold text-[var(--muted)] transition hover:text-[var(--accent)]"
							onclick={() => recentDocs.clear()}>{m.homeRecentClear()}</button
						>
					</div>
					<div class="flex flex-wrap gap-2">
						{#each recentPages as rp (rp.slug)}
							<a
								href="/docs/{rp.slug}"
								class="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm font-semibold text-[var(--strong)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
							>
								<span class="size-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true"></span>
								{rp.text[lang].name}
							</a>
						{/each}
					</div>
				</div>
			{/if}
		</div>

		<nav aria-label={m.docsNav()} class="mt-10 space-y-12">
			{#each filtered as group (group.id)}
				{@const section = SECTION_TEXT[group.id]}
				<section aria-labelledby="section-{group.id}">
					<div
						use:reveal={{ y: 14 }}
						class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-[var(--line)] pb-3"
					>
						<h2 id="section-{group.id}" class="text-xl font-extrabold text-[var(--strong)]">
							{section.title()}
						</h2>
						<p class="text-sm text-[var(--muted)]">{section.text()}</p>
					</div>
					<ul class="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{#each group.docs as doc, i (doc.slug)}
							<li class="relative" use:reveal={{ y: 16, delay: Math.min(i * 45, 180) }}>
								<a
									id={`doc-${doc.slug}`}
									href={doc.href}
									class="group flex h-full gap-4 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 pr-12 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
									class:kb-active={flat[activeIndex]?.slug === doc.slug}
								>
									{#if doc.bot}
										<LoadingImage
											src={doc.bot.avatar}
											alt=""
											width="44"
											height="44"
											class="size-11 shrink-0 rounded-full ring-2 ring-[var(--accent)]/30"
										/>
									{:else if docLogo(doc)}
										<LoadingImage
											src={docLogo(doc) ?? ''}
											alt=""
											width="44"
											height="44"
											class="size-11 shrink-0 rounded-full object-cover shadow-sm"
										/>
									{:else}
										<span
											class="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"
										>
											<DocIcon name={doc.icon} />
										</span>
									{/if}
									<span class="min-w-0">
										<span
											class="flex items-center gap-1.5 font-bold text-[var(--strong)] group-hover:text-[var(--accent)]"
										>
											{@render hi(doc.text[lang].name)}
											<IconArrowRight
												class="size-4 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"
												aria-hidden="true"
											/>
										</span>
										<span class="mt-1 block text-sm leading-relaxed text-[var(--muted)]">
											{@render hi(doc.text[lang].summary)}
										</span>
									</span>
								</a>
								<button
									type="button"
									class="fav-btn absolute top-3 right-3 z-10 grid size-9 place-items-center rounded-full border border-[var(--line)] bg-[var(--card)]/90 text-[var(--muted)] shadow-sm backdrop-blur transition hover:scale-110 hover:border-[var(--accent)] hover:text-[var(--accent)] pointer-coarse:size-11 pointer-coarse:hover:scale-100"
									class:is-fav={docFavorites.has(doc.slug)}
									aria-label={docFavorites.has(doc.slug)
										? m.toolsFavoriteRemove()
										: m.toolsFavoriteAdd()}
									aria-pressed={docFavorites.has(doc.slug)}
									title={docFavorites.has(doc.slug)
										? m.toolsFavoriteRemove()
										: m.toolsFavoriteAdd()}
									onclick={(e) => {
										e.preventDefault();
										e.stopPropagation();
										docFavorites.toggle(doc.slug);
									}}
								>
									<IconStar
										class="size-4 {docFavorites.has(doc.slug) ? 'fill-current' : ''}"
										aria-hidden="true"
									/>
								</button>
							</li>
						{/each}
					</ul>
				</section>
			{/each}
			{#if filtered.length === 0}
				<p
					class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 text-sm text-[var(--muted)]"
				>
					{section === 'favorites' && !q ? m.docsNoFavorites() : m.docsNoResults()}
				</p>
			{/if}
		</nav>

		<SiteFooter />
	</main>
{/key}

<style>
	.fav-btn :global(svg) {
		transition:
			transform 180ms ease,
			fill 180ms ease;
	}
	.fav-btn.is-fav {
		color: #f5b301;
		border-color: color-mix(in srgb, #f5b301 45%, var(--line));
		background: color-mix(in srgb, #f5b301 10%, var(--card));
	}
	.fav-btn.is-fav :global(svg) {
		fill: currentColor;
		animation: fav-pop 260ms cubic-bezier(0.2, 1.2, 0.4, 1);
	}
	.fav-btn:hover :global(svg) {
		transform: scale(1.12);
	}
	@keyframes fav-pop {
		0% {
			transform: scale(0.7);
		}
		60% {
			transform: scale(1.25);
		}
		100% {
			transform: scale(1);
		}
	}
	.hl {
		border-radius: 0.3em;
		padding: 0 0.12em;
		background: color-mix(in srgb, var(--accent) 24%, transparent);
		color: inherit;
		animation: hl-in 180ms ease-out;
	}
	.kb-active {
		border-color: var(--accent);
		box-shadow:
			0 0 0 3px var(--ring),
			0 12px 36px #0002;
		animation: kb-pop 260ms cubic-bezier(0.2, 1.4, 0.3, 1);
	}
	@keyframes kb-pop {
		0% {
			transform: scale(0.985);
		}
		60% {
			transform: scale(1.012);
		}
		100% {
			transform: scale(1);
		}
	}
	@keyframes hl-in {
		from {
			background: transparent;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.fav-btn,
		.fav-btn :global(svg) {
			transition: none;
			animation: none;
		}
		.hl {
			animation: none;
		}
		.kb-active {
			animation: none;
		}
	}
</style>
