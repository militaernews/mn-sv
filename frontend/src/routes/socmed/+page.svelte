<script lang="ts">
	/** Start of the research toolkit: type once what is known, open every search that fits. */
	import { onMount } from 'svelte';
	import { flip } from 'svelte/animate';
	import { building } from '$app/env';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconHistory from '~icons/lucide/history';
	import IconPin from '~icons/lucide/pin';
	import IconRuler from '~icons/lucide/ruler';
	import IconSearch from '~icons/lucide/search';
	import IconShuffle from '~icons/lucide/shuffle';
	import FilterChips from '#lib/FilterChips.svelte';
	import SearchField from '#lib/SearchField.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { m } from '#lib/paraglide/messages.js';
	import { revealing } from '#lib/reveal.js';
	import BookmarkletCard from '#lib/socmed/BookmarkletCard.svelte';
	import PageIcon from '#lib/socmed/PageIcon.svelte';
	import QuickSearch from '#lib/socmed/QuickSearch.svelte';
	import SearchList from '#lib/socmed/SearchList.svelte';
	import SearchLogList from '#lib/socmed/SearchLogList.svelte';
	import { fieldKind, missingKinds } from '#lib/socmed/facts.js';
	import {
		known,
		loadMemory,
		readLastPage,
		readPlatform,
		toolMemory
	} from '#lib/socmed/memory.svelte.js';
	import { pinned } from '#lib/socmed/pinned.svelte.js';
	import {
		DEFAULT_QUICK_PLATFORM,
		QUICK_PLATFORMS,
		allTools,
		pagePath,
		searchToolkit,
		type ToolHit
	} from '#lib/socmed/search.js';
	import { isGone } from '#lib/socmed/state.js';
	import { TOOLKIT } from '#lib/socmed/toolkit.js';
	import type { ToolkitPage } from '#lib/socmed/types.js';
	import { FACT_LABEL, pageIntro } from '#lib/socmed/wording.js';

	const RESULT_LIMIT = 24;
	/** Searches per page in the overview of everything that fits. */
	const PER_PAGE = 3;
	const YOURS = 6;

	const pages = TOOLKIT.filter((item) => item.sections.length > 0);
	const tools = allTools(pages);
	const working = tools.filter(({ tool }) => !isGone(tool));
	const workingOn = (item: ToolkitPage) => working.filter((hit) => hit.page === item).length;

	let platform = $state(DEFAULT_QUICK_PLATFORM);
	// Search params are unavailable while prerendering the page to a static file.
	let filter = $state(building ? '' : (page.url.searchParams.get('q') ?? ''));
	let showAll = $state(false);
	let lastPageId = $state<string | null>(null);

	onMount(() => {
		loadMemory();
		pinned.ensureLoaded();
		const stored = readPlatform();
		if (stored && QUICK_PLATFORMS.some((item) => item.id === stored)) platform = stored;
		lastPageId = readLastPage();
	});
	const lastPage = $derived(
		pages.find((item) => item.id.toLowerCase() === lastPageId?.toLowerCase())
	);

	/** Everything that can be opened with what is known, page by page. */
	const fitting = $derived(
		known.empty
			? []
			: working.filter(
					({ tool }) => tool.fields?.length && missingKinds(tool, known.facts).length === 0
				)
	);
	const readyOn = (item: ToolkitPage) => fitting.filter((hit) => hit.page === item).length;
	const fittingPages = $derived(pages.filter((item) => readyOn(item) > 0));
	let picked = $state('all');
	// The chosen page can stop fitting while the text changes.
	const chosen = $derived(fittingPages.some((item) => item.id === picked) ? picked : 'all');
	const fittingGroups = $derived(
		fittingPages
			.filter((item) => chosen === 'all' || item.id === chosen)
			.map((item) => {
				const hits = fitting.filter((hit) => hit.page === item);
				return {
					page: item,
					total: hits.length,
					hits: hits.slice(0, chosen === 'all' ? PER_PAGE : 99)
				};
			})
	);

	/** Starred searches first, then the ones used last. */
	const yours = $derived(
		[...new Set([...toolMemory.starred, ...toolMemory.recent])]
			.flatMap((id) => working.find((hit) => hit.id === id) ?? [])
			.slice(0, YOURS)
	);

	/** The searches are named in English. What they ask for has a name in every language, so
	 *  "Ort" or "ім’я" finds something too. */
	const inOwnWords = ({ tool }: ToolHit) =>
		(tool.fields ?? [])
			.map((field) => {
				const kind = fieldKind(field);
				return kind ? FACT_LABEL[kind]() : '';
			})
			.join(' ');
	const hits = $derived(searchToolkit(pages, filter, inOwnWords));
	const searches = $derived(hits.filter((hit) => !hit.tool.bookmarklet));
	const scripts = $derived(hits.filter((hit) => hit.tool.bookmarklet));
	const shown = $derived(showAll ? searches : searches.slice(0, RESULT_LIMIT));
	const filtering = $derived(filter.trim().length > 0);

	const usable = pages.filter((item) => workingOn(item) > 0);
	const quiet = pages.filter((item) => workingOn(item) === 0);
	/** Pinned pages first; the others keep their order. */
	const ordered = $derived(
		usable.toSorted((a, b) => Number(pinned.has(b.id)) - Number(pinned.has(a.id)))
	);
	/** A page glides to its new place when it is pinned. */
	const glide = () => ({
		duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260,
		easing: (t: number) => 1 - (1 - t) ** 3
	});

	/** Opens a random toolkit page, for when you do not know where to start. */
	function openRandom() {
		const pick = usable[Math.floor(Math.random() * usable.length)];
		if (pick) void goto(pagePath(pick));
	}

	/** Keep the filter in the address bar so a search can be shared or restored. What is typed
	 *  in the quick search stays out of it: that is somebody's research. */
	$effect(() => keepInUrl({ q: [filter.trim(), ''] }));
	$effect(() => {
		// A new filter starts with a short list again.
		void filter;
		showAll = false;
	});
</script>

{#key localeState.value}
	<SeoHead title={m.socmedTitle()} description={m.socmedText()} path="/socmed" />

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 pb-16 sm:px-6">
		<header class="pt-8 pb-5 sm:pt-12">
			<h1 class="text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
				{m.socmedTitle()}
			</h1>
			<p class="mt-3 max-w-2xl text-base leading-relaxed text-[var(--muted)]">
				{m.socmedLead()}
			</p>
		</header>

		<QuickSearch bind:platform />

		<p class="sr-only" role="status">
			{#if fitting.length}{m.socmedFitting({ count: fitting.length })}{/if}
		</p>
		{#if known.query.trim() && !fitting.length}
			<p class="hint">{m.socmedFittingNone()}</p>
		{:else if fitting.length}
			<section class="mt-8" aria-labelledby="fitting-title">
				<h2 id="fitting-title" class="title">
					{m.socmedFitting({ count: fitting.length })}
				</h2>
				<div class="mt-3">
					<FilterChips
						small
						label={m.socmedPages()}
						value={chosen}
						onpick={(id) => (picked = id)}
						options={[
							{ id: 'all', label: m.toolsFilterAll(), count: fitting.length },
							...fittingPages.map((item) => ({
								id: item.id,
								label: item.title,
								count: readyOn(item)
							}))
						]}
					/>
				</div>
				<div class={['fits', chosen !== 'all' && 'is-one']}>
					{#each fittingGroups as group (group.page.id)}
						<article>
							<h3>
								<a href={pagePath(group.page)}>
									<PageIcon page={group.page} class="size-4 text-[var(--accent)]" />
									{group.page.title}
								</a>
							</h3>
							<SearchList hits={group.hits} plain />
							{#if group.total > group.hits.length}
								<a class="more" href={pagePath(group.page)}>
									{m.socmedAllHere({ count: group.total })}
									<IconArrowRight class="size-4" aria-hidden="true" />
								</a>
							{/if}
						</article>
					{/each}
				</div>
			</section>
		{/if}

		{#if yours.length && !known.query.trim()}
			<section class="mt-8" aria-labelledby="yours-title">
				<h2 id="yours-title" class="title">{m.socmedYours()}</h2>
				<p class="sub">{m.socmedYoursText()}</p>
				<div class="mt-3"><SearchList hits={yours} context /></div>
			</section>
		{/if}

		<section class="mt-10" aria-labelledby="finder-title">
			<h2 id="finder-title" class="title">{m.socmedFinderTitle()}</h2>
			<p class="sub">{m.socmedFinderText()}</p>
			<div class="finder">
				<SearchField
					bind:value={filter}
					class="min-w-0 grow basis-full sm:basis-72"
					label={m.socmedFinderPlaceholder()}
					found={m.socmedResults({ count: hits.length })}
				/>
				{#if lastPage && !filtering}
					<a href={pagePath(lastPage)} class="control">
						<IconHistory class="size-4 text-[var(--accent)]" aria-hidden="true" />
						{m.socmedContinue({ page: lastPage.title })}
					</a>
				{/if}
				<button type="button" class="control" onclick={openRandom}>
					<IconShuffle class="size-4 text-[var(--accent)]" aria-hidden="true" />
					{m.socmedRandom()}
				</button>
			</div>

			{#if filtering}
				<h3 class="results">{m.socmedResults({ count: hits.length })}</h3>
				{#if searches.length}
					<SearchList hits={shown} context />
					{#if searches.length > shown.length}
						<button type="button" class="control mt-3" onclick={() => (showAll = true)}>
							{m.socmedShowAll({ count: searches.length })}
						</button>
					{/if}
				{/if}
				{#if scripts.length}
					<ul class="scripts" role="list">
						{#each scripts as hit (hit.id)}<BookmarkletCard {hit} context />{/each}
					</ul>
				{/if}
				{#if !hits.length}
					<div class="nothing">
						<IconSearch class="size-6 text-[var(--accent)]" aria-hidden="true" />
						<p>{m.socmedNoResults({ query: filter.trim() })}</p>
						<button type="button" class="control" onclick={() => (filter = '')}>
							{m.socmedClearFilter()}
						</button>
					</div>
				{/if}
			{:else}
				<ul class="pages" role="list">
					{#each ordered as item, index (item.id)}
						{const ready = $derived(readyOn(item))}
						{const on = $derived(pinned.has(item.id))}
						<li
							class="tile"
							animate:flip={glide()}
							{@attach revealing({ y: 12, delay: Math.min(index * 40, 160) })}
						>
							<a href={pagePath(item)} data-sveltekit-preload-code="viewport">
								<span class="icon"><PageIcon page={item} /></span>
								<span class="words">
									<strong>{item.title}</strong>
									<span class="about">{pageIntro(item.id)}</span>
									<span class="counts">
										{m.socmedToolCount({ count: workingOn(item) })}
										{#if ready}
											<span class="ready">{m.socmedReadyCount({ count: ready })}</span>
										{/if}
									</span>
								</span>
							</a>
							<button
								type="button"
								class="pin"
								aria-pressed={on}
								aria-label="{on ? m.socmedUnpin() : m.socmedPin()}: {item.title}"
								title={on ? m.socmedUnpin() : m.socmedPin()}
								onclick={() => pinned.toggle(item.id)}
							>
								<IconPin class="size-4" aria-hidden="true" />
							</button>
						</li>
					{/each}
					<li class="tile is-last" {@attach revealing({ y: 12, delay: 160 })}>
						<a href="/socmed/converters">
							<span class="icon"><IconRuler class="size-5" aria-hidden="true" /></span>
							<span class="words">
								<strong>{m.convTitle()}</strong>
								<span class="about">{m.convLead()}</span>
							</span>
						</a>
						<span class="pin" aria-hidden="true"><IconArrowRight class="size-4" /></span>
					</li>
				</ul>
				{#if quiet.length}
					<p class="quiet">
						{m.socmedGonePages()}:
						{#each quiet as item (item.id)}<a href={pagePath(item)}>{item.title}</a>{/each}
					</p>
				{/if}
			{/if}
		</section>

		<div class="mt-10"><SearchLogList /></div>
	</main>
{/key}

<style>
	.title {
		font-size: 1.25rem;
		font-weight: 800;
		color: var(--strong);
	}
	.sub {
		margin-top: 0.25rem;
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.hint {
		margin-top: 1rem;
		border-radius: 1rem;
		border: 1px dashed var(--line);
		padding: 0.9rem 1.1rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.fits {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.9rem;
		margin-top: 0.9rem;
	}
	.fits article {
		display: flex;
		min-width: 0;
		flex-direction: column;
		overflow: clip;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
	}
	.fits h3 {
		border-bottom: 1px solid var(--line);
		font-size: 0.85rem;
		font-weight: 800;
		color: var(--strong);
	}
	.fits h3 a {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		padding-inline: 1rem;
	}
	.fits h3 a:hover,
	.fits .more:hover {
		color: var(--accent);
	}
	.fits .more {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		margin-top: auto;
		border-top: 1px solid var(--line);
		padding-inline: 1rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--muted);
	}
	.finder {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin-top: 0.9rem;
	}
	.control {
		display: inline-flex;
		min-height: 2.875rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		background: var(--card);
		padding-inline: 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			color 150ms ease;
	}
	@media (max-width: 40rem) {
		.finder .control {
			flex-grow: 1;
			justify-content: center;
			padding-inline: 0.75rem;
		}
	}
	.control:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.results {
		margin: 1.25rem 0 0.75rem;
		font-size: 0.95rem;
		font-weight: 800;
		color: var(--strong);
	}
	.scripts,
	.pages {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
	}
	.scripts {
		margin-top: 0.9rem;
	}
	.pages {
		margin-top: 1.1rem;
	}
	.nothing {
		display: grid;
		justify-items: center;
		gap: 0.75rem;
		border: 1px dashed var(--line);
		border-radius: 1.1rem;
		padding: 2rem 1rem;
		text-align: center;
		font-size: 0.9rem;
		color: var(--muted);
	}
	.tile {
		position: relative;
		display: flex;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		transition:
			transform 180ms ease,
			border-color 180ms ease;
	}
	.tile:hover {
		transform: translateY(-2px);
		border-color: var(--accent);
	}
	.tile a {
		display: flex;
		min-width: 0;
		flex: 1;
		gap: 0.85rem;
		border-radius: inherit;
		padding: 1rem 3.4rem 1rem 1rem;
	}
	.icon {
		display: grid;
		width: 2.5rem;
		height: 2.5rem;
		flex: none;
		place-items: center;
		border-radius: 0.8rem;
		background: var(--accent-soft);
		color: var(--accent);
		transition: transform 180ms ease;
	}
	.tile:hover .icon {
		transform: scale(1.06);
	}
	.words {
		display: grid;
		min-width: 0;
		align-content: start;
		gap: 0.2rem;
	}
	.words strong {
		font-size: 1rem;
		line-height: 1.35;
		font-weight: 800;
		color: var(--strong);
	}
	.about {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		font-size: 0.85rem;
		line-height: 1.45;
		color: var(--muted);
	}
	.counts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem 0.6rem;
		margin-top: 0.15rem;
		font-size: 0.78rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.ready {
		border-radius: 999px;
		background: var(--accent-soft);
		padding: 0.05rem 0.55rem;
		color: var(--accent);
	}
	.quiet {
		margin-top: 0.75rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.quiet a {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		padding-inline: 0.35rem;
		font-weight: 700;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.quiet a:hover {
		color: var(--accent);
	}
	.pin {
		position: absolute;
		top: 0.45rem;
		right: 0.45rem;
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		place-items: center;
		border-radius: 999px;
		color: var(--muted);
		transition:
			color 150ms ease,
			background-color 150ms ease,
			transform 180ms ease;
	}
	button.pin:hover {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.pin[aria-pressed='true'] {
		transform: rotate(-30deg);
		color: var(--accent);
	}
	.pin[aria-pressed='true'] :global(svg) {
		fill: currentColor;
	}
	@media (min-width: 40rem) {
		.pages {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (min-width: 62rem) {
		.fits:not(.is-one),
		.scripts {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.pages {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
		.is-last {
			grid-column: 1 / -1;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.fits article {
			animation: fit-in 200ms ease-out;
		}
	}
	@keyframes fit-in {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.control,
		.tile,
		.icon,
		.pin {
			transition: none;
		}
		.tile:hover,
		.tile:hover .icon {
			transform: none;
		}
	}
</style>
