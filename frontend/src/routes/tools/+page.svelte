<script lang="ts">
	/** Every MilitärNews tool, bot and game in one place: search, filter, sort, save. */
	import { flip } from 'svelte/animate';
	import { fade } from 'svelte/transition';
	import { building } from '$app/env';
	import { page } from '$app/state';
	import IconGrid from '~icons/lucide/layout-grid';
	import IconLink from '~icons/lucide/link';
	import IconRows from '~icons/lucide/rows-3';
	import IconSearch from '~icons/lucide/search';
	import IconShuffle from '~icons/lucide/shuffle';
	import IconStar from '~icons/lucide/star';
	import IconX from '~icons/lucide/x';
	import ProjectCard from '#lib/ProjectCard.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { favorites } from '#lib/favorites.svelte.js';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { keepInUrl, openHref } from '#lib/navigate.js';
	import { rank, rankWish } from '#lib/paletteSearch.js';
	import { m } from '#lib/paraglide/messages.js';
	import { PROJECTS, type Project } from '#lib/projects.js';
	import { recentTools } from '#lib/recent.svelte.js';
	import { recentSearches } from '#lib/recentSearches.svelte.js';
	import { revealing } from '#lib/reveal.js';
	import { isTyping, shortcuts } from '#lib/shortcuts.svelte.js';
	import { TASKS } from '#lib/tasks.js';
	import { copyText, toasts } from '#lib/toast.svelte.js';
	import { toolGroups, type ToolGroupId } from '#lib/toolGroups.js';

	type Filter = ToolGroupId | 'all' | 'favorites';
	type Sort = 'featured' | 'az' | 'recent';
	const FILTERS: Filter[] = ['all', 'favorites', 'site', 'bots', 'games', 'more'];
	const SORTS: Sort[] = ['featured', 'az', 'recent'];

	const lang = $derived(contentLang(localeState.value));
	// Search params are unavailable while prerendering the page to a static file.
	const params = building ? new URLSearchParams() : page.url.searchParams;
	const oneOf = <T extends string>(list: T[], value: string | null): T =>
		list.find((item) => item === value) ?? list[0];

	let q = $state(params.get('q') ?? '');
	let filter = $state<Filter>(oneOf(FILTERS, params.get('group')));
	let sort = $state<Sort>(oneOf(SORTS, params.get('sort')));
	let view = $state<'cards' | 'list'>(params.get('view') === 'list' ? 'list' : 'cards');
	let searchInput = $state<HTMLInputElement>();

	$effect(() => {
		favorites.ensureLoaded();
		recentSearches.ensureLoaded();
		recentTools.ensureLoaded();
	});

	const groups = toolGroups(PROJECTS);
	const titles: Record<ToolGroupId, () => string> = {
		site: m.uiToolsTitle,
		bots: m.uiBotsTitle,
		games: m.uiGamesTitle,
		more: m.toolsMoreTitle
	};
	const texts: Record<ToolGroupId, () => string> = {
		site: m.uiToolsText,
		bots: m.uiBotsText,
		games: m.uiGamesText,
		more: m.toolsMoreText
	};

	/** The tools as the search sees them, with the wishes people have as extra words. */
	const entries = $derived(
		groups.flatMap((group) =>
			group.projects.map((project) => ({
				project,
				group: group.id,
				title: project.text[lang].name,
				text: `${project.text[lang].tagline} ${project.text[lang].description}`,
				keywords: TASKS.filter((task) => task.project.id === project.id)
					.map((task) => `${task.label()} ${task.keywords}`)
					.join(' ')
			}))
		)
	);
	const typed = $derived(q.trim().length > 0);
	const allowed = $derived(
		entries.filter(
			({ project, group }) =>
				filter === 'all' || (filter === 'favorites' ? favorites.has(project.id) : group === filter)
		)
	);
	/** Hits, best first. A sentence that fits no tool word for word is read as a wish. */
	const hits = $derived.by(() => {
		if (!typed) return [];
		const strict = rank(allowed, q);
		return (strict.length ? strict : rankWish(allowed, q)).map((entry) => entry.project);
	});

	const sorted = (list: Project[]) => {
		if (sort === 'az')
			return list.toSorted((a, b) => a.text[lang].name.localeCompare(b.text[lang].name, lang));
		if (sort === 'recent') {
			// Used tools first, in the order they were last opened; the rest keep their order.
			const place = ({ id }: Project) => {
				const index = recentTools.ids.indexOf(id);
				return index === -1 ? recentTools.ids.length : index;
			};
			return list.toSorted((a, b) => place(a) - place(b));
		}
		return list;
	};
	/** Sections by kind; one list of hits, best first, while something is typed. */
	const sections = $derived<{ id: ToolGroupId | 'hits'; projects: Project[] }[]>(
		typed
			? hits.length
				? [{ id: 'hits', projects: hits }]
				: []
			: groups
					.map(({ id }) => ({
						id,
						projects: sorted(
							allowed.filter((entry) => entry.group === id).map((entry) => entry.project)
						)
					}))
					.filter((group) => group.projects.length > 0)
	);
	/** Everything on the page in reading order, for the arrow keys. */
	const flat = $derived(sections.flatMap((group) => group.projects));
	const counts = $derived<Record<Filter, number>>({
		all: entries.length,
		favorites: entries.filter(({ project }) => favorites.has(project.id)).length,
		site: 0,
		bots: 0,
		games: 0,
		more: 0,
		...Object.fromEntries(groups.map((group) => [group.id, group.projects.length]))
	});
	const filterLabel = (id: Filter) =>
		id === 'all' ? m.toolsFilterAll() : id === 'favorites' ? m.toolsFavorites() : titles[id]();

	/** The card the arrow keys or the surprise picked. */
	let spot = $state<string | null>(null);
	$effect(() => {
		// A new query or filter starts the selection over.
		void q;
		void filter;
		spot = null;
	});

	const calm = () =>
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const show = (id: string, block: ScrollLogicalPosition = 'nearest') =>
		document.getElementById(id)?.scrollIntoView({ block });

	function onWindowKeydown(event: KeyboardEvent) {
		if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
		if (isTyping(event.target)) return;
		event.preventDefault();
		searchInput?.focus();
	}
	$effect(() =>
		shortcuts.register([
			{ keys: ['/'], label: m.toolsShortcutSearch },
			{ keys: ['↑', '↓'], label: m.toolsShortcutMove },
			{ keys: ['Enter'], label: m.toolsShortcutOpen },
			{ keys: ['Esc'], label: m.toolsShortcutClose }
		])
	);

	function onSearchKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			if (q) q = '';
			else searchInput?.blur();
		} else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			if (!flat.length) return;
			const at = flat.findIndex((project) => project.id === spot);
			const next = Math.min(
				Math.max(at + (event.key === 'ArrowDown' ? 1 : -1), 0),
				flat.length - 1
			);
			spot = flat[next].id;
			show(spot);
		} else if (event.key === 'Enter') {
			const target = flat.find((project) => project.id === spot) ?? (typed ? flat[0] : undefined);
			if (!target) return;
			if (typed) recentSearches.add('tools', q);
			recentTools.add(target.id);
			void openHref(target.href);
		} else return;
		event.preventDefault();
	}

	/** Lets the highlight run over the cards in view and stop on a random one. */
	let spinning = $state(false);
	async function surprise() {
		const pool = flat.filter((project) => project.kind !== 'guide' && project.id !== spot);
		if (spinning || !pool.length) return;
		const winner = pool[Math.floor(Math.random() * pool.length)];
		if (!calm()) {
			spinning = true;
			const seen = pool.filter(({ id }) => {
				const box = document.getElementById(id)?.getBoundingClientRect();
				return box && box.bottom > 80 && box.top < window.innerHeight - 40;
			});
			const HOPS = seen.length > 2 ? 13 : 0;
			for (let hop = 0; hop < HOPS; hop++) {
				spot = seen[hop % seen.length].id;
				// Starts fast and slows down towards the end.
				await new Promise((done) => setTimeout(done, 55 + 210 * (hop / HOPS) ** 2.4));
			}
			spinning = false;
		}
		spot = winner.id;
		show(winner.id, 'center');
		const { name } = winner.text[lang];
		toasts.show(m.toolsSurprise({ name }), {
			tone: 'info',
			action: {
				label: m.homeTaskOpen({ name }),
				run: () => {
					recentTools.add(winner.id);
					void openHref(winner.href);
				}
			}
		});
	}

	function clearFavorites() {
		const before = favorites.ids;
		favorites.clear();
		toasts.show(m.toolsFavoritesCleared(), {
			action: { label: m.toastUndo(), run: () => favorites.set(before) }
		});
	}

	// The filter bar pins below the site header; a 1px sentinel above it tells
	// us when it is stuck so the border and blur fade in.
	let sentinel = $state<HTMLElement>();
	let stuck = $state(false);
	$effect(() => {
		if (!sentinel) return;
		const observer = new IntersectionObserver(([entry]) => (stuck = !entry.isIntersecting));
		observer.observe(sentinel);
		return () => observer.disconnect();
	});

	function pick(id: Filter, button: HTMLElement) {
		filter = id;
		button.scrollIntoView({ block: 'nearest', inline: 'center' });
		// The new list starts at its beginning, not somewhere in the middle.
		if (stuck) sentinel?.scrollIntoView({ block: 'start' });
	}

	$effect(() =>
		keepInUrl({
			q: [q.trim(), ''],
			group: [filter, 'all'],
			sort: [sort, 'featured'],
			view: [view, 'cards']
		})
	);

	/** Cards glide to their new place when a filter or sort changes the list. */
	const glide = () => ({
		duration: calm() ? 0 : 260,
		easing: (t: number) => 1 - (1 - t) ** 3
	});
</script>

<svelte:window onkeydown={onWindowKeydown} />

{#snippet star(project: Project)}
	{const saved = $derived(favorites.has(project.id))}
	{const label = $derived(saved ? m.toolsFavoriteRemove() : m.toolsFavoriteAdd())}
	<button
		type="button"
		class={['star', view === 'list' && 'in-row', saved && 'is-saved']}
		aria-label="{label}: {project.text[lang].name}"
		aria-pressed={saved}
		title={label}
		onclick={() => favorites.toggle(project.id)}
	>
		<IconStar class="size-4" aria-hidden="true" />
	</button>
{/snippet}

{#key localeState.value}
	<SeoHead title={m.toolsTitle()} description={m.toolsLead()} path="/tools" />

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 pb-16 sm:px-6">
		<header class="pt-8 pb-5 sm:pt-12">
			<h1
				{@attach revealing({ y: 20 })}
				class="text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl"
			>
				{m.toolsTitle()}
			</h1>
			<p
				{@attach revealing({ y: 16, delay: 60 })}
				class="mt-3 max-w-2xl text-base leading-relaxed text-[var(--muted)]"
			>
				{m.toolsLead()}
			</p>

			<div class="controls" {@attach revealing({ y: 12, delay: 100 })}>
				<label class="search">
					<IconSearch class="size-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
					<input
						bind:this={searchInput}
						bind:value={q}
						onkeydown={onSearchKeydown}
						type="text"
						role="searchbox"
						autocomplete="off"
						enterkeyhint="go"
						aria-label={m.toolsSearch()}
						placeholder={m.toolsSearch()}
					/>
					{#if typed}
						<span class="found" role="status">
							{m.toolsCount({ count: hits.length, total: counts.all })}
						</span>
						<button type="button" aria-label={m.searchClear()} onclick={() => (q = '')}>
							<IconX class="size-4" aria-hidden="true" />
						</button>
					{:else}
						<kbd aria-hidden="true">/</kbd>
					{/if}
				</label>
				<button type="button" class="control" onclick={surprise} disabled={spinning}>
					<IconShuffle class={['size-4', spinning && 'is-turning']} aria-hidden="true" />
					{m.toolsRandom()}
				</button>
				<label class="control">
					<span class="text-[var(--muted)]">{m.toolsSort()}</span>
					<select bind:value={sort} disabled={typed}>
						<option value="featured">{m.toolsSortFeatured()}</option>
						<option value="az">{m.toolsSortAz()}</option>
						<option value="recent">{m.toolsSortRecent()}</option>
					</select>
				</label>
				<div class="views" role="group" aria-label={m.toolsView()}>
					<button
						type="button"
						aria-pressed={view === 'cards'}
						aria-label={m.toolsViewCards()}
						title={m.toolsViewCards()}
						onclick={() => (view = 'cards')}
					>
						<IconGrid class="size-4" aria-hidden="true" />
					</button>
					<button
						type="button"
						aria-pressed={view === 'list'}
						aria-label={m.toolsViewList()}
						title={m.toolsViewList()}
						onclick={() => (view = 'list')}
					>
						<IconRows class="size-4" aria-hidden="true" />
					</button>
				</div>
			</div>

			{#if recentTools.ids.length && !typed}
				<div class="recent" role="group" aria-label={m.homeRecentTitle()}>
					<span class="recent-title">{m.homeRecentTitle()}</span>
					{#each recentTools.ids as id (id)}
						{const project = $derived(PROJECTS.find((item) => item.id === id))}
						{#if project}
							<a href={project.href} class="chip-in recent-chip">{project.text[lang].name}</a>
						{/if}
					{/each}
					<button
						type="button"
						class="recent-clear"
						aria-label={m.homeRecentClear()}
						title={m.homeRecentClear()}
						onclick={() => recentTools.clear()}
					>
						<IconX class="size-3.5" aria-hidden="true" />
					</button>
				</div>
			{/if}
			{#if recentSearches.list('tools').length && !typed}
				<div class="recent" role="group" aria-label={m.searchRecent()}>
					<span class="recent-title">{m.searchRecent()}</span>
					{#each recentSearches.list('tools') as term (term)}
						<button type="button" class="chip-in recent-chip" onclick={() => (q = term)}>
							<IconSearch class="size-3" aria-hidden="true" />
							{term}
						</button>
					{/each}
					<button
						type="button"
						class="recent-clear"
						aria-label={m.searchClear()}
						onclick={() => recentSearches.clear('tools')}
					>
						<IconX class="size-3.5" aria-hidden="true" />
					</button>
				</div>
			{/if}
		</header>

		<div class="sentinel" bind:this={sentinel} aria-hidden="true"></div>
		<div class={['toolbar', stuck && 'is-stuck']}>
			<div class="filters" role="group" aria-label={m.toolsFilterLabel()}>
				{#each FILTERS as id (id)}
					<button
						type="button"
						aria-pressed={filter === id}
						onclick={(event) => pick(id, event.currentTarget)}
					>
						{filterLabel(id)}
						{#key counts[id]}<span class="count">{counts[id]}</span>{/key}
					</button>
				{/each}
			</div>
			{#if typed || filter !== 'all'}
				<div class="toolbar-more" in:fade={{ duration: calm() ? 0 : 140 }}>
					{#if filter === 'favorites' && counts.favorites > 0}
						<button type="button" class="quiet" onclick={clearFavorites}>
							<IconX class="size-4" aria-hidden="true" />
							{m.toolsFavoritesClear()}
						</button>
					{/if}
					<button
						type="button"
						class="quiet"
						onclick={() => copyText(location.href, m.docsLinkCopied(), m.toastCopyFailed())}
					>
						<IconLink class="size-4" aria-hidden="true" />
						{m.docsCopyLink()}
					</button>
				</div>
			{/if}
		</div>

		{#each sections as group (group.id)}
			<section
				aria-label={group.id === 'hits' ? m.toolsTitle() : titles[group.id]()}
				class="mb-12 scroll-mt-36"
				animate:flip={glide()}
			>
				{#if group.id !== 'hits'}
					<div class="mb-4" {@attach revealing({ y: 14 })}>
						<h2 class="text-xl font-extrabold tracking-tight text-[var(--strong)] sm:text-2xl">
							{titles[group.id]()}
						</h2>
						<p class="mt-1 text-sm text-[var(--muted)]">{texts[group.id]()}</p>
					</div>
				{/if}
				<ul
					class={[
						'grid grid-cols-1 gap-3',
						group.projects.length > 1 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'max-w-xl'
					]}
				>
					{#each group.projects as project, i (project.id)}
						<li
							class="relative"
							animate:flip={glide()}
							{@attach revealing({ y: 20, delay: Math.min(i * 60, 240) })}
						>
							<ProjectCard
								{project}
								{lang}
								variant={view === 'list' ? 'row' : 'tile'}
								features
								query={q}
								active={spot === project.id}
							/>
							{@render star(project)}
						</li>
					{/each}
				</ul>
			</section>
		{/each}
		{#if !sections.length}
			<div class="nothing" in:fade={{ duration: calm() ? 0 : 160 }}>
				<IconStar class="size-7 text-[var(--accent)]" aria-hidden="true" />
				<p>{filter === 'favorites' && !typed ? m.toolsNoFavorites() : m.toolsNoResults()}</p>
				<div class="flex flex-wrap justify-center gap-2">
					{#if typed}
						<button
							type="button"
							class="control"
							onclick={() =>
								window.dispatchEvent(new CustomEvent('open-command-palette', { detail: q.trim() }))}
						>
							<IconSearch class="size-4" aria-hidden="true" />
							{m.homeTaskSearch()}
						</button>
					{/if}
					<button
						type="button"
						class="control"
						onclick={() => {
							q = '';
							filter = 'all';
						}}
					>
						<IconGrid class="size-4" aria-hidden="true" />
						{m.toolsTitle()}
					</button>
				</div>
			</div>
		{/if}

		<SiteFooter />
	</main>
{/key}

<style>
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		margin-top: 1.5rem;
	}
	.search {
		display: flex;
		min-width: 0;
		min-height: 2.875rem;
		flex: 1 1 18rem;
		align-items: center;
		gap: 0.6rem;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		background: var(--card);
		padding-inline: 0.9rem 0.3rem;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}
	.search:focus-within {
		border-color: var(--accent);
		box-shadow: 0 0 0 4px var(--ring);
	}
	.search input {
		min-width: 0;
		flex: 1;
		align-self: stretch;
		background: transparent;
		font-size: 1rem;
		color: var(--strong);
		outline: none;
	}
	.search input::placeholder {
		color: var(--muted);
	}
	.search button {
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 0.65rem;
		color: var(--muted);
	}
	.search button:hover {
		background: var(--bg-2);
		color: var(--strong);
	}
	.search kbd {
		margin-right: 0.6rem;
		border: 1px solid var(--line);
		border-radius: 0.4rem;
		background: var(--bg-2);
		padding: 0.05rem 0.45rem;
		font-family: inherit;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--muted);
	}
	.found {
		flex-shrink: 0;
		font-size: 0.8rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	@media (hover: none) {
		.search kbd {
			display: none;
		}
	}
	.control {
		display: inline-flex;
		min-height: 2.875rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		background: var(--card);
		padding-inline: 0.9rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			color 150ms ease,
			transform 150ms ease;
	}
	.control:hover,
	.control:focus-within {
		border-color: var(--accent);
	}
	button.control:active {
		transform: scale(0.97);
	}
	.control select {
		align-self: stretch;
		background: var(--card);
		font-weight: 700;
		color: var(--strong);
		cursor: pointer;
		outline: none;
	}
	.control select:disabled {
		opacity: 0.55;
	}
	.control :global(.is-turning) {
		animation: turning 600ms linear infinite;
	}
	@keyframes turning {
		to {
			rotate: 360deg;
		}
	}
	.views {
		display: inline-flex;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		background: var(--card);
		padding: 0.2rem;
	}
	.views button {
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.375rem;
		border-radius: 0.7rem;
		color: var(--muted);
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	.views button:hover {
		color: var(--strong);
	}
	.views button[aria-pressed='true'] {
		background: var(--accent-soft);
		color: var(--accent);
	}
	/* On phones the search takes the first line and the rest shares the second. */
	@media (width < 40rem) {
		.search {
			flex-basis: 100%;
		}
		.control {
			flex: 1 1 auto;
			justify-content: center;
			padding-inline: 0.7rem;
		}
		label.control > span {
			display: none;
		}
	}
	.recent {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		overflow-x: auto;
		margin: 0.75rem -1rem 0;
		padding-inline: 1rem;
		scrollbar-width: none;
	}
	.recent-title {
		flex: none;
		font-size: 0.78rem;
		font-weight: 600;
		color: var(--muted);
	}
	.recent-chip {
		position: relative;
		display: inline-flex;
		min-height: 2rem;
		flex: none;
		align-items: center;
		gap: 0.3rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding-inline: 0.75rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--ink);
		transition:
			border-color 150ms ease,
			color 150ms ease;
	}
	.recent-chip:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	/* The pills are small; what a finger hits is not. */
	.recent-chip::after,
	.recent-clear::after {
		content: '';
		position: absolute;
		inset: -0.4rem 0;
	}
	.recent-clear {
		position: relative;
		display: grid;
		flex: none;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
		color: var(--muted);
	}
	.recent-clear:hover {
		background: var(--bg-2);
		color: var(--strong);
	}
	.sentinel {
		height: 1px;
		scroll-margin-top: calc(var(--site-header, 4rem) - 1px);
	}
	.toolbar {
		position: sticky;
		top: var(--site-header, 4rem);
		z-index: 30;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin: 0 -1rem 1rem;
		padding: 0.6rem 1rem;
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
	/* One line that scrolls sideways; it fades out where there is more. */
	.filters {
		display: flex;
		min-width: 0;
		flex: 1;
		gap: 0.5rem;
		overflow-x: auto;
		margin-block: -0.25rem;
		padding-block: 0.25rem;
		padding-right: 2rem;
		scrollbar-width: none;
		mask-image: linear-gradient(to left, transparent, #000 2rem);
	}
	.filters button {
		display: inline-flex;
		min-height: 2.75rem;
		flex: none;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		white-space: nowrap;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			color 150ms ease,
			transform 150ms ease;
	}
	.filters button:hover {
		border-color: var(--accent);
	}
	.filters button:active {
		transform: scale(0.96);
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
	.toolbar-more {
		display: none;
		flex: none;
		gap: 0.25rem;
	}
	.quiet {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		border-radius: 0.75rem;
		padding-inline: 0.75rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--muted);
	}
	.quiet:hover {
		background: var(--accent-soft);
		color: var(--accent);
	}
	@media (width >= 40rem) {
		.toolbar {
			margin-inline: -1.5rem;
			padding-inline: 1.5rem;
		}
		.toolbar-more {
			display: flex;
		}
		.recent {
			margin-inline: 0;
			padding-inline: 0;
		}
	}
	.star {
		position: absolute;
		top: 0.7rem;
		right: 0.7rem;
		z-index: 10;
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		color: var(--muted);
		transition:
			border-color 150ms ease,
			color 150ms ease,
			transform 150ms ease;
	}
	.star::after {
		content: '';
		position: absolute;
		inset: -0.3rem;
	}
	.star.in-row {
		top: 50%;
		translate: 0 -50%;
	}
	li:has(> .in-row) :global(.row) {
		padding-right: 3.75rem;
	}
	/* The star sits where the tile has its arrow. */
	li:has(> .star:not(.in-row)) :global(.card-arrow) {
		visibility: hidden;
	}
	.star:hover {
		border-color: var(--accent);
		color: var(--accent);
		transform: scale(1.08);
	}
	.star.is-saved {
		border-color: color-mix(in srgb, #f5b301 45%, var(--line));
		background: color-mix(in srgb, #f5b301 12%, var(--card));
		color: #d99a00;
	}
	.star.is-saved :global(svg) {
		fill: currentColor;
	}
	.nothing {
		display: grid;
		justify-items: center;
		gap: 0.9rem;
		margin-bottom: 3rem;
		border: 1px dashed var(--line);
		border-radius: 1.25rem;
		padding: 2.5rem 1.5rem;
		text-align: center;
		font-size: 0.95rem;
		color: var(--muted);
	}
	@media (prefers-reduced-motion: no-preference) {
		.star.is-saved :global(svg) {
			animation: star-pop 300ms cubic-bezier(0.2, 1.2, 0.4, 1);
		}
		.count {
			animation: count-in 240ms ease-out;
		}
	}
	@keyframes star-pop {
		0% {
			transform: scale(0.6) rotate(-30deg);
		}
		60% {
			transform: scale(1.3);
		}
	}
	@keyframes count-in {
		from {
			transform: translateY(-4px);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.control,
		.filters button,
		.star,
		.toolbar {
			transition: none;
		}
		.control :global(.is-turning) {
			animation: none;
		}
	}
</style>
