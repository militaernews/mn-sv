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
	import EmptyState from '#lib/EmptyState.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import PageShell from '#lib/PageShell.svelte';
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

	<PageShell>
		<PageHeader title={m.socmedTitle()} lead={m.socmedLead()} />

		<QuickSearch bind:platform />

		<p class="sr-only" role="status">
			{#if fitting.length}{m.socmedFitting({ count: fitting.length })}{/if}
		</p>
		{#if known.query.trim() && !fitting.length}
			<p
				class="mt-4 rounded-2xl border border-dashed border-line px-[1.1rem] py-[0.9rem] text-sm text-muted"
			>
				{m.socmedFittingNone()}
			</p>
		{:else if fitting.length}
			<section class="mt-8" aria-labelledby="fitting-title">
				<h2 id="fitting-title" class="text-xl font-extrabold text-strong">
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
				<div
					class={[
						'mt-[0.9rem] grid grid-cols-[minmax(0,1fr)] gap-[0.9rem]',
						chosen === 'all' && 'min-[62rem]:grid-cols-2'
					]}
				>
					{#each fittingGroups as group (group.page.id)}
						<article
							class="flex min-w-0 flex-col overflow-clip rounded-[1.1rem] border border-line bg-card motion-safe:animate-[fit-in_200ms_ease-out]"
						>
							<h3 class="border-b border-line text-[0.85rem] font-extrabold text-strong">
								<a
									href={pagePath(group.page)}
									class="flex min-h-11 items-center gap-2 px-4 hover:text-accent"
								>
									<PageIcon page={group.page} class="size-4 text-accent" />
									{group.page.title}
								</a>
							</h3>
							<SearchList hits={group.hits} plain />
							{#if group.total > group.hits.length}
								<a
									class="mt-auto flex min-h-11 items-center justify-between gap-2 border-t border-line px-4 text-[0.85rem] font-bold text-muted hover:text-accent"
									href={pagePath(group.page)}
								>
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
				<h2 id="yours-title" class="text-xl font-extrabold text-strong">{m.socmedYours()}</h2>
				<p class="mt-1 text-sm leading-normal text-muted">{m.socmedYoursText()}</p>
				<div class="mt-3"><SearchList hits={yours} context /></div>
			</section>
		{/if}

		<section class="mt-10" aria-labelledby="finder-title">
			<h2 id="finder-title" class="text-xl font-extrabold text-strong">{m.socmedFinderTitle()}</h2>
			<p class="mt-1 text-sm leading-normal text-muted">{m.socmedFinderText()}</p>
			<div class="mt-[0.9rem] flex flex-wrap gap-[0.6rem]">
				<SearchField
					bind:value={filter}
					class="min-w-0 grow basis-full sm:basis-72"
					label={m.socmedFinderPlaceholder()}
					found={m.socmedResults({ count: hits.length })}
				/>
				{#if lastPage && !filtering}
					<a
						href={pagePath(lastPage)}
						class="inline-flex min-h-[2.875rem] items-center gap-2 rounded-[0.9rem] border border-line bg-card px-4 text-sm font-bold text-strong transition-[border-color,color] duration-150 ease-[ease] hover:border-accent hover:text-accent motion-reduce:transition-none [@media(max-width:40rem)]:grow [@media(max-width:40rem)]:justify-center [@media(max-width:40rem)]:px-3"
					>
						<IconHistory class="size-4 text-accent" aria-hidden="true" />
						{m.socmedContinue({ page: lastPage.title })}
					</a>
				{/if}
				<button
					type="button"
					class="inline-flex min-h-[2.875rem] items-center gap-2 rounded-[0.9rem] border border-line bg-card px-4 text-sm font-bold text-strong transition-[border-color,color] duration-150 ease-[ease] hover:border-accent hover:text-accent motion-reduce:transition-none [@media(max-width:40rem)]:grow [@media(max-width:40rem)]:justify-center [@media(max-width:40rem)]:px-3"
					onclick={openRandom}
				>
					<IconShuffle class="size-4 text-accent" aria-hidden="true" />
					{m.socmedRandom()}
				</button>
			</div>

			{#if filtering}
				<h3 class="mt-5 mb-3 text-[0.95rem] font-extrabold text-strong">
					{m.socmedResults({ count: hits.length })}
				</h3>
				{#if searches.length}
					<SearchList hits={shown} context />
					{#if searches.length > shown.length}
						<button
							type="button"
							class="mt-3 inline-flex min-h-[2.875rem] items-center gap-2 rounded-[0.9rem] border border-line bg-card px-4 text-sm font-bold text-strong transition-[border-color,color] duration-150 ease-[ease] hover:border-accent hover:text-accent motion-reduce:transition-none"
							onclick={() => (showAll = true)}
						>
							{m.socmedShowAll({ count: searches.length })}
						</button>
					{/if}
				{/if}
				{#if scripts.length}
					<ul
						class="mt-[0.9rem] grid grid-cols-[minmax(0,1fr)] gap-3 min-[62rem]:grid-cols-2"
						role="list"
					>
						{#each scripts as hit (hit.id)}<BookmarkletCard {hit} context />{/each}
					</ul>
				{/if}
				{#if !hits.length}
					<div
						class="grid justify-items-center gap-3 rounded-[1.1rem] border border-dashed border-line px-4 py-8 text-center text-[0.9rem] text-muted"
					>
						<IconSearch class="size-6 text-accent" aria-hidden="true" />
						<p>{m.socmedNoResults({ query: filter.trim() })}</p>
						<button
							type="button"
							class="inline-flex min-h-[2.875rem] items-center gap-2 rounded-[0.9rem] border border-line bg-card px-4 text-sm font-bold text-strong transition-[border-color,color] duration-150 ease-[ease] hover:border-accent hover:text-accent motion-reduce:transition-none"
							onclick={() => (filter = '')}
						>
							{m.socmedClearFilter()}
						</button>
					</div>
				{/if}
			{:else}
				<ul
					class="mt-[1.1rem] grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 min-[62rem]:grid-cols-3"
					role="list"
				>
					{#each ordered as item, index (item.id)}
						{const ready = $derived(readyOn(item))}
						{const on = $derived(pinned.has(item.id))}
						<li
							class="group relative flex rounded-[1.1rem] border border-line bg-card transition-[translate,border-color] duration-[180ms] ease-[ease] hover:border-accent motion-safe:hover:-translate-y-[2px] motion-reduce:transition-none"
							animate:flip={glide()}
							{@attach revealing({ y: 12, delay: Math.min(index * 40, 160) })}
						>
							<a
								href={pagePath(item)}
								data-sveltekit-preload-code="viewport"
								class="flex min-w-0 flex-1 gap-[0.85rem] rounded-[inherit] py-4 pr-[3.4rem] pl-4"
							>
								<span
									class="grid size-10 flex-none place-items-center rounded-[0.8rem] bg-accent-soft text-accent transition-[scale] duration-[180ms] ease-[ease] motion-safe:group-hover:scale-[1.06] motion-reduce:transition-none"
									><PageIcon page={item} /></span
								>
								<span class="grid min-w-0 content-start gap-[0.2rem]">
									<strong class="text-base leading-[1.35] font-extrabold text-strong"
										>{item.title}</strong
									>
									<span class="line-clamp-3 [line-clamp:3] text-[0.85rem] leading-[1.45] text-muted"
										>{pageIntro(item.id)}</span
									>
									<span
										class="mt-[0.15rem] flex flex-wrap items-center gap-x-[0.6rem] gap-y-[0.35rem] text-[0.78rem] font-bold tabular-nums text-muted"
									>
										{m.socmedToolCount({ count: workingOn(item) })}
										{#if ready}
											<span
												class="rounded-full bg-accent-soft px-[0.55rem] py-[0.05rem] text-accent"
												>{m.socmedReadyCount({ count: ready })}</span
											>
										{/if}
									</span>
								</span>
							</a>
							<button
								type="button"
								class={[
									'absolute top-[0.45rem] right-[0.45rem] grid size-11 place-items-center rounded-full motion-safe:[transition:color_150ms_ease,background-color_150ms_ease,rotate_180ms_ease] hover:bg-accent-soft hover:text-accent',
									on ? 'rotate-[-30deg] text-accent' : 'text-muted'
								]}
								aria-pressed={on}
								aria-label="{on ? m.socmedUnpin() : m.socmedPin()}: {item.title}"
								title={on ? m.socmedUnpin() : m.socmedPin()}
								onclick={() => pinned.toggle(item.id)}
							>
								<IconPin class={['size-4', on && 'fill-current']} aria-hidden="true" />
							</button>
						</li>
					{/each}
					<li
						class="group relative flex rounded-[1.1rem] border border-line bg-card transition-[translate,border-color] duration-[180ms] ease-[ease] hover:border-accent motion-safe:hover:-translate-y-[2px] motion-reduce:transition-none min-[62rem]:col-span-full"
						{@attach revealing({ y: 12, delay: 160 })}
					>
						<a
							href="/socmed/converters"
							class="flex min-w-0 flex-1 gap-[0.85rem] rounded-[inherit] py-4 pr-[3.4rem] pl-4"
						>
							<span
								class="grid size-10 flex-none place-items-center rounded-[0.8rem] bg-accent-soft text-accent transition-[scale] duration-[180ms] ease-[ease] motion-safe:group-hover:scale-[1.06] motion-reduce:transition-none"
								><IconRuler class="size-5" aria-hidden="true" /></span
							>
							<span class="grid min-w-0 content-start gap-[0.2rem]">
								<strong class="text-base leading-[1.35] font-extrabold text-strong"
									>{m.convTitle()}</strong
								>
								<span class="line-clamp-3 [line-clamp:3] text-[0.85rem] leading-[1.45] text-muted"
									>{m.convLead()}</span
								>
							</span>
						</a>
						<span
							class="absolute top-[0.45rem] right-[0.45rem] grid size-11 place-items-center rounded-full text-muted"
							aria-hidden="true"><IconArrowRight class="size-4" /></span
						>
					</li>
				</ul>
				{#if quiet.length}
					<p class="mt-3 text-[0.8rem] text-muted">
						{m.socmedGonePages()}:
						{#each quiet as item (item.id)}<a
								class="inline-flex min-h-11 items-center px-[0.35rem] font-bold underline underline-offset-[3px] hover:text-accent"
								href={pagePath(item)}>{item.title}</a
							>{/each}
					</p>
				{/if}
			{/if}
		</section>

		<div class="mt-10"><SearchLogList /></div>
	</PageShell>
{/key}

<style>
	@keyframes -global-fit-in {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
</style>
