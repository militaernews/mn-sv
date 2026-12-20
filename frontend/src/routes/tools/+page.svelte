<script lang="ts">
	/** Every MilitärNews tool, bot and game in one place, filterable by kind. */
	import ProjectCard from '#lib/ProjectCard.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import IconSearch from '~icons/lucide/search';
	import IconX from '~icons/lucide/x';
	import IconShuffle from '~icons/lucide/shuffle';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import IconStar from '~icons/lucide/star';
	import IconKeyboard from '~icons/lucide/keyboard';
	import { replaceState } from '$app/navigation';
	import { building } from '$app/env';
	import { page } from '$app/state';
	import { flip } from 'svelte/animate';
	import { reveal } from '#lib/reveal.js';
	import { openHref } from '#lib/navigate.js';
	import { m } from '#lib/paraglide/messages.js';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { PROJECTS, type Project } from '#lib/projects.js';
	import { toolGroups, type ToolGroupId } from '#lib/toolGroups.js';
	import { favorites } from '#lib/favorites.svelte.js';
	import { recentTools } from '#lib/recent.svelte.js';
	import { recentSearches } from '#lib/recentSearches.svelte.js';

	const lang = $derived(contentLang(localeState.value));
	// Search params are unavailable while prerendering the page to a static file.
	const initialParams = building ? new URLSearchParams() : page.url.searchParams;
	const initialQ = initialParams.get('q') ?? '';
	const initialFilter = initialParams.get('group');
	let filter = $state<ToolGroupId | 'all' | 'favorites'>(
		initialFilter === 'site' ||
			initialFilter === 'bots' ||
			initialFilter === 'games' ||
			initialFilter === 'more' ||
			initialFilter === 'favorites'
			? initialFilter
			: 'all'
	);
	let q = $state(initialQ);
	let copied = $state(false);
	let searchInput = $state<HTMLInputElement | null>(null);
	let sort = $state<'featured' | 'az' | 'recent'>(
		initialParams.get('sort') === 'az' || initialParams.get('sort') === 'recent'
			? (initialParams.get('sort') as 'az' | 'recent')
			: 'featured'
	);

	let shortcutsDialog = $state<HTMLDialogElement>();
	function onWindowKeydown(e: KeyboardEvent) {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		const target = e.target as HTMLElement | null;
		const tag = target?.tagName?.toLowerCase();
		const typing =
			tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable;
		if (e.key === '?') {
			if (typing) return;
			e.preventDefault();
			shortcutsDialog?.showModal();
			return;
		}
		if (e.key !== '/' || typing) return;
		// The search field is hidden on phones: never focus what cannot be seen.
		if (!searchInput || searchInput.offsetParent === null) return;
		e.preventDefault();
		searchInput.focus();
	}
	/** The keys this page understands, for the help dialog. */
	const SHORTCUTS = [
		{ keys: ['/'], label: m.toolsShortcutSearch },
		{ keys: ['↑', '↓'], label: m.toolsShortcutMove },
		{ keys: ['Enter'], label: m.toolsShortcutOpen },
		{ keys: ['Esc'], label: m.toolsShortcutClose },
		{ keys: ['?'], label: m.toolsShortcutHelp }
	];
	async function copyLink() {
		try {
			await navigator.clipboard.writeText(window.location.href);
			copied = true;
			setTimeout(() => (copied = false), 1800);
		} catch {}
	}

	const groups = toolGroups(PROJECTS);
	const titles: Record<ToolGroupId, () => string> = {
		site: () => m.uiToolsTitle(),
		bots: () => m.uiBotsTitle(),
		games: () => m.uiGamesTitle(),
		more: () => m.toolsMoreTitle()
	};
	const texts: Record<ToolGroupId, () => string> = {
		site: () => m.uiToolsText(),
		bots: () => m.uiBotsText(),
		games: () => m.uiGamesText(),
		more: () => m.toolsMoreText()
	};
	const needle = $derived(q.trim().toLowerCase());
	const matches = (project: Project) => {
		if (!needle) return true;
		const name = project.text[lang].name.toLowerCase();
		const desc = project.text[lang].description.toLowerCase();
		const tagline = project.text[lang].tagline.toLowerCase();
		return name.includes(needle) || desc.includes(needle) || tagline.includes(needle);
	};
	const sortProjects = (list: Project[]) => {
		if (sort === 'az') {
			return list.toSorted((a, b) => a.text[lang].name.localeCompare(b.text[lang].name, lang));
		}
		if (sort === 'recent') {
			// Used tools first, in the order they were last opened; the rest keep their order.
			const order = recentTools.ids;
			const place = (project: Project) => {
				const index = order.indexOf(project.id);
				return index === -1 ? order.length : index;
			};
			return list.toSorted((a, b) => place(a) - place(b));
		}
		return list;
	};
	const shown = $derived(
		groups
			.filter((group) => filter === 'all' || filter === 'favorites' || group.id === filter)
			.map((group) => ({
				...group,
				projects: sortProjects(
					group.projects.filter(
						(p) => matches(p) && (filter !== 'favorites' || favorites.has(p.id))
					)
				)
			}))
			.filter((group) => group.projects.length > 0)
	);
	const total = groups.reduce((sum, group) => sum + group.projects.length, 0);
	const shownCount = $derived(shown.reduce((sum, group) => sum + group.projects.length, 0));
	$effect(() => {
		favorites.ensureLoaded();
		recentSearches.ensureLoaded();
		recentTools.ensureLoaded();
	});
	const favCount = $derived(favorites.count);
	const wide = (projects: Project[]) => projects.length > 1;
	const firstMatch = $derived(shown[0]?.projects[0] ?? null);
	/** Flat list in DOM order, for arrow-key selection in the search box. */
	const flat = $derived(shown.flatMap((group) => group.projects));
	let activeIndex = $state(-1);

	// The filter bar pins below the site header; a 1px sentinel above it tells
	// us when it is stuck so the border and blur fade in.
	let toolbarSentinel = $state<HTMLElement>();
	let toolbarStuck = $state(false);

	$effect(() => {
		const el = toolbarSentinel;
		if (!el || typeof IntersectionObserver === 'undefined') return;
		const observer = new IntersectionObserver(([entry]) => {
			toolbarStuck = !entry.isIntersecting;
		});
		observer.observe(el);
		return () => observer.disconnect();
	});

	$effect(() => {
		// A new query or filter starts the selection over.
		void q;
		void filter;
		activeIndex = -1;
	});

	$effect(() => {
		const project = flat[activeIndex];
		if (!project) return;
		document.getElementById(project.id)?.scrollIntoView({ block: 'nearest' });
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
			recentSearches.add('tools', q);
			void openHref(target.href);
		}
	}

	/** Cards glide to their new place when a filter or sort changes the list. */
	const flipOptions = () =>
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
			? { duration: 0 }
			: { duration: 260, easing: (t: number) => 1 - Math.pow(1 - t, 3) };

	$effect(() => {
		const url = new URL(page.url.href);
		const nextQ = q.trim();
		if (nextQ) url.searchParams.set('q', nextQ);
		else url.searchParams.delete('q');
		if (filter !== 'all') url.searchParams.set('group', filter);
		else url.searchParams.delete('group');
		if (sort !== 'featured') url.searchParams.set('sort', sort);
		else url.searchParams.delete('sort');
		const next = url.pathname + url.search + url.hash;
		const current = page.url.pathname + page.url.search + page.url.hash;
		if (next === current) return;
		// A shallow update keeps focus and scroll while typing; written once typing pauses,
		// since browsers throttle history updates.
		const timer = setTimeout(() => {
			try {
				replaceState(next, page.state);
			} catch {
				// router not ready yet; the filter still applies
			}
		}, 250);
		return () => clearTimeout(timer);
	});
</script>

<svelte:window onkeydown={onWindowKeydown} />

{#key localeState.value}
	<SeoHead title={m.toolsTitle()} description={m.toolsLead()} path="/tools" />

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 pb-16 sm:px-6">
		<header class="py-8 sm:py-12">
			<h1
				use:reveal={{ y: 20 }}
				class="text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl"
			>
				{m.toolsTitle()}
			</h1>
			<p
				use:reveal={{ y: 16, delay: 60 }}
				class="mt-3 max-w-2xl text-base leading-relaxed text-[var(--muted)]"
			>
				{m.toolsLead()}
			</p>

			<div
				class="mt-6 flex max-w-xl flex-wrap items-center gap-2"
				use:reveal={{ y: 12, delay: 100 }}
			>
				<label
					class="hidden min-w-0 flex-1 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 transition-colors focus-within:border-[var(--accent)] sm:flex"
				>
					<IconSearch class="size-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
					<input
						bind:this={searchInput}
						bind:value={q}
						onkeydown={onSearchKeydown}
						aria-activedescendant={activeIndex >= 0 ? flat[activeIndex]?.id : undefined}
						type="search"
						placeholder={m.toolsSearch()}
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
							>{shownCount}</span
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
						const all = PROJECTS.filter((p) => p.kind !== 'guide');
						const pick = all[Math.floor(Math.random() * all.length)];
						if (pick) void openHref(pick.href);
					}}
				>
					<IconShuffle class="size-4" aria-hidden="true" />
					{m.toolsRandom()}
				</button>
				{#if filter === 'favorites' && favCount > 0}
					<button
						type="button"
						class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm font-semibold text-[var(--muted)] transition hover:border-red-400 hover:text-red-500"
						onclick={() => {
							favorites.clear();
						}}
					>
						<IconX class="size-4" aria-hidden="true" />
						{m.toolsFavoritesClear()}
					</button>
				{/if}
				{#if q || filter !== 'all'}
					<button
						type="button"
						class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm font-semibold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
						onclick={() => {
							q = '';
							filter = 'all';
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

			{#if recentTools.ids.length && !q}
				<div
					class="mt-3 hidden flex-wrap items-center gap-1.5 sm:flex"
					role="group"
					aria-label={m.homeRecentTitle()}
				>
					<span class="text-xs font-semibold text-[var(--muted)]">{m.homeRecentTitle()}</span>
					{#each recentTools.ids as id (id)}
						{const project = $derived(PROJECTS.find((item) => item.id === id))}
						{#if project}
							<a
								href={project.href}
								class="chip-in inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--card)] px-2.5 py-1 text-xs font-semibold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
							>
								{project.text[lang].name}
							</a>
						{/if}
					{/each}
					<button
						type="button"
						class="grid size-6 place-items-center rounded-full text-[var(--muted)] transition hover:bg-[var(--bg-2)] hover:text-[var(--strong)]"
						aria-label={m.homeRecentClear()}
						title={m.homeRecentClear()}
						onclick={() => recentTools.clear()}
					>
						<IconX class="size-3.5" aria-hidden="true" />
					</button>
				</div>
			{/if}

			{#if recentSearches.list('tools').length && !q}
				<div
					class="mt-3 hidden flex-wrap items-center gap-1.5 sm:flex"
					role="group"
					aria-label={m.searchRecent()}
				>
					{#each recentSearches.list('tools') as term (term)}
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
						onclick={() => recentSearches.clear('tools')}
					>
						<IconX class="size-3.5" aria-hidden="true" />
					</button>
				</div>
			{/if}
		</header>

		<div class="h-px" bind:this={toolbarSentinel} aria-hidden="true"></div>
		<div class="toolbar" class:is-stuck={toolbarStuck}>
			<div class="toolbar-row">
				<div class="filters" role="group" aria-label={m.toolsFilterLabel()}>
					<button type="button" aria-pressed={filter === 'all'} onclick={() => (filter = 'all')}>
						{m.toolsFilterAll()} <span class="count">{total}</span>
					</button>
					<button
						type="button"
						aria-pressed={filter === 'favorites'}
						onclick={() => (filter = 'favorites')}
					>
						{m.toolsFavorites()} <span class="count">{favCount}</span>
					</button>
					{#each groups as group (group.id)}
						<button
							type="button"
							aria-pressed={filter === group.id}
							onclick={() => (filter = group.id)}
						>
							{titles[group.id]()} <span class="count">{group.projects.length}</span>
						</button>
					{/each}
				</div>
				<div class="flex items-center gap-2 text-sm">
					<button
						type="button"
						class="sort-btn inline-flex items-center"
						aria-label={m.toolsShortcuts()}
						title={m.toolsShortcuts()}
						onclick={() => shortcutsDialog?.showModal()}
					>
						<IconKeyboard class="size-4" aria-hidden="true" />
					</button>
					<span class="font-semibold text-[var(--muted)]">{m.toolsSort()}</span>
					<div class="inline-flex rounded-xl border border-[var(--line)] bg-[var(--card)] p-1">
						<button
							type="button"
							class="sort-btn"
							aria-pressed={sort === 'featured'}
							onclick={() => (sort = 'featured')}>{m.toolsSortFeatured()}</button
						>
						<button
							type="button"
							class="sort-btn"
							aria-pressed={sort === 'az'}
							onclick={() => (sort = 'az')}>{m.toolsSortAz()}</button
						>
						<button
							type="button"
							class="sort-btn"
							aria-pressed={sort === 'recent'}
							onclick={() => (sort = 'recent')}>{m.toolsSortRecent()}</button
						>
					</div>
				</div>
			</div>
		</div>

		{#each shown as group (group.id)}
			<section
				aria-labelledby="tools-{group.id}"
				class="mb-12 scroll-mt-36"
				animate:flip={flipOptions()}
			>
				<div class="mb-4" use:reveal={{ y: 14 }}>
					<h2
						id="tools-{group.id}"
						class="text-xl font-extrabold tracking-tight text-[var(--strong)] sm:text-2xl"
					>
						{titles[group.id]()}
					</h2>
					<p class="mt-1 text-sm text-[var(--muted)]">{texts[group.id]()}</p>
				</div>
				<ul
					class="grid grid-cols-1 gap-3 {wide(group.projects)
						? 'sm:grid-cols-2 lg:grid-cols-3'
						: 'max-w-xl'}"
				>
					{#each group.projects as project, i (project.id)}
						<li
							class="relative"
							animate:flip={flipOptions()}
							use:reveal={{ y: 20, delay: Math.min(i * 60, 240) }}
						>
							<ProjectCard
								{project}
								{lang}
								features
								query={q}
								active={flat[activeIndex]?.id === project.id}
							/>
							<button
								type="button"
								class="fav-btn absolute top-3 right-3 z-10 grid size-9 place-items-center rounded-full border border-[var(--line)] bg-[var(--card)]/90 text-[var(--muted)] shadow-sm backdrop-blur transition hover:scale-110 hover:border-[var(--accent)] hover:text-[var(--accent)]"
								class:is-fav={favorites.has(project.id)}
								aria-label={favorites.has(project.id)
									? m.toolsFavoriteRemove()
									: m.toolsFavoriteAdd()}
								aria-pressed={favorites.has(project.id)}
								title={favorites.has(project.id) ? m.toolsFavoriteRemove() : m.toolsFavoriteAdd()}
								onclick={(e) => {
									e.preventDefault();
									e.stopPropagation();
									favorites.toggle(project.id);
								}}
							>
								<IconStar
									class="size-4 {favorites.has(project.id) ? 'fill-current' : ''}"
									aria-hidden="true"
								/>
							</button>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
		{#if shown.length === 0}
			<p
				class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 text-sm text-[var(--muted)]"
				use:reveal={{ y: 10 }}
			>
				{filter === 'favorites' && !q ? m.toolsNoFavorites() : m.toolsNoResults()}
			</p>
		{/if}

		<dialog
			bind:this={shortcutsDialog}
			class="m-auto w-[min(28rem,92vw)] overscroll-contain rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 text-[var(--ink)] backdrop:bg-black/50"
			aria-labelledby="shortcuts-title"
			onclick={(event) => {
				if (event.target === shortcutsDialog) shortcutsDialog?.close();
			}}
		>
			<h2 id="shortcuts-title" class="text-lg font-extrabold text-[var(--strong)]">
				{m.toolsShortcuts()}
			</h2>
			<dl class="mt-4 grid gap-2.5 text-sm">
				{#each SHORTCUTS as shortcut (shortcut.keys.join())}
					<div class="flex items-center justify-between gap-3">
						<dt class="text-[var(--muted)]">{shortcut.label()}</dt>
						<dd class="flex shrink-0 gap-1">
							{#each shortcut.keys as key (key)}
								<kbd class="key">{key}</kbd>
							{/each}
						</dd>
					</div>
				{/each}
			</dl>
			<form method="dialog" class="mt-5 flex justify-end">
				<button
					class="rounded-full border border-[var(--line)] px-4 py-2 text-sm font-bold text-[var(--strong)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
				>
					{m.uiClose()}
				</button>
			</form>
		</dialog>
	</main>
{/key}

<style>
	.filters {
		display: flex;
		flex-wrap: nowrap;
		gap: 0.5rem;
		overflow-x: auto;
		padding-bottom: 0.15rem;
		scrollbar-width: none;
	}
	.filters::-webkit-scrollbar {
		display: none;
	}
	@media (min-width: 640px) {
		.filters {
			flex-wrap: wrap;
			overflow: visible;
		}
	}
	.toolbar {
		position: sticky;
		top: var(--site-header, 4rem);
		z-index: 30;
		margin: 0 -1rem;
		padding: 0.6rem 1rem 0.65rem;
		border-bottom: 1px solid transparent;
		transition:
			border-color 200ms ease,
			background-color 200ms ease,
			box-shadow 200ms ease;
	}
	.toolbar.is-stuck {
		border-bottom-color: var(--line);
		background: color-mix(in srgb, var(--bg) 82%, transparent);
		backdrop-filter: blur(14px);
		box-shadow: 0 10px 24px -12px color-mix(in srgb, var(--bg) 70%, transparent);
	}
	.toolbar-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
	}
	@media (min-width: 640px) {
		.toolbar {
			margin: 0 -1.5rem;
			padding-inline: 1.5rem;
		}
	}
	.filters button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			color 150ms ease;
	}
	.filters button:hover {
		border-color: var(--accent);
	}
	.filters button[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	.count {
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 14%, transparent);
		padding: 0 0.45rem;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
	}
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
	.sort-btn {
		min-height: 2rem;
		padding: 0 0.75rem;
		border-radius: 0.6rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			background-color 150ms ease,
			color 150ms ease,
			transform 150ms ease;
	}
	.sort-btn:hover {
		color: var(--strong);
	}
	.sort-btn[aria-pressed='true'] {
		background: var(--accent-soft);
		color: var(--accent);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 30%, transparent);
	}
	.key {
		min-width: 1.6rem;
		border-radius: 0.375rem;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0.1rem 0.4rem;
		text-align: center;
		font-size: 0.7rem;
		font-weight: 700;
		color: var(--muted);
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
	@media (prefers-reduced-motion: reduce) {
		.filters button,
		.fav-btn,
		.fav-btn :global(svg),
		.sort-btn,
		.toolbar {
			transition: none;
			animation: none;
		}
	}
</style>
