<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade } from 'svelte/transition';
	import { afterNavigate, goto, refreshAll } from '$app/navigation';
	import { navigating } from '$app/state';
	import IconDices from '~icons/lucide/dices';
	import IconPlus from '~icons/lucide/plus';
	import IconSearchX from '~icons/lucide/search-x';
	import IconSliders from '~icons/lucide/sliders-horizontal';
	import IconX from '~icons/lucide/x';
	import BottomSheet from '#lib/BottomSheet.svelte';
	import EmptyState from '#lib/EmptyState.svelte';
	import FilterChips from '#lib/FilterChips.svelte';
	import Notice from '#lib/Notice.svelte';
	import SearchField from '#lib/SearchField.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import { trail } from '#lib/trail.svelte.js';
	import ChannelFilters from '#lib/newsmix/components/ChannelFilters.svelte';
	import ChannelRows from '#lib/newsmix/components/ChannelRows.svelte';
	import DrawnCard from '#lib/newsmix/components/DrawnCard.svelte';
	import PairSwitch from '#lib/newsmix/components/PairSwitch.svelte';
	import RecentChannels from '#lib/newsmix/components/RecentChannels.svelte';
	import { categoryLabel, isCategory } from '#lib/newsmix/analysis.js';
	import { full } from '#lib/newsmix/format.js';
	import { languageLabel } from '#lib/newsmix/languages.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import {
		filterCount,
		isFiltered,
		queryHref,
		queryParams,
		type ChannelQuery,
		type Sort
	} from '#lib/newsmix/query.js';
	import { channelRefs } from '#lib/newsmix/recentChannels.js';
	import type { ChannelPage, ChannelSummary } from '#lib/newsmix/types.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const locale = $derived(localeState.value);
	const query = $derived(data.query);

	// The first page comes from the server; "load more" appends to it until the
	// query changes and a new first page arrives.
	let items = $derived(data.page.items);
	let next = $derived(data.page.next);
	let loadingMore = $state(false);
	let moreFailed = $state(false);

	// Seeded once; afterNavigate keeps it in sync with the URL afterwards.
	let search = $state(untrack(() => data.query.q));
	let input = $state<HTMLInputElement>();
	let searchBox = $state<HTMLFormElement>();
	let offer = $state<HTMLElement>();
	let focused = $state(false);
	let narrow = $state(true);
	let rows = $state<ReturnType<typeof ChannelRows>>();
	let filtersOpen = $state(false);
	let drawing = $state(false);

	// Back/forward and links change the URL without typing: mirror it.
	afterNavigate(({ type }) => {
		if (type !== 'goto') search = data.query.q;
	});

	const updating = $derived(navigating.to?.url.pathname === '/newsmix');
	const filtered = $derived(isFiltered(query));
	const narrowed = $derived(filterCount(query));

	const sorts = $derived<{ value: Sort; label: string }[]>([
		...(query.q ? [{ value: 'relevance' as const, label: m.nmSortRelevance() }] : []),
		{ value: 'cited', label: m.nmSortCited() },
		{ value: 'subscribers', label: m.nmSortSubscribers() },
		{ value: 'active', label: m.nmSortActive() },
		{ value: 'posts', label: m.nmSortPosts() },
		{ value: 'name', label: m.nmSortName() }
	]);

	const address = (patch: Partial<ChannelQuery>) => queryHref('/newsmix', { ...query, ...patch });

	const countries = $derived([
		{ id: '', label: m.nmFilterAll() },
		...data.facets.regions
			.filter((facet, i) => (i < 8 && facet.count > 0) || facet.value === query.region)
			.map((facet) => ({
				id: facet.value,
				label: `${regionFlag(facet.value) ?? ''} ${regionName(facet.value, locale)}`.trim(),
				count: facet.count
			}))
	]);

	/** What narrows the list right now, each with the address without it. */
	const active = $derived(
		[
			query.region && {
				label: `${regionFlag(query.region) ?? ''} ${regionName(query.region, locale)}`.trim(),
				href: address({ region: '' })
			},
			query.kind && {
				label: isCategory(query.kind) ? categoryLabel(query.kind) : query.kind,
				href: address({ kind: '' })
			},
			query.lang && {
				label: languageLabel(query.lang, locale),
				href: address({ lang: '' })
			},
			query.official && { label: m.nmOfficial(), href: address({ official: false }) }
		].filter((item) => typeof item === 'object')
	);

	function apply(patch: Partial<ChannelQuery>, replace = false) {
		const nextQuery = { ...query, ...patch };
		// A new search ranks by relevance unless a sort was chosen explicitly.
		if ('q' in patch && !('sort' in patch)) {
			if (nextQuery.q && !query.q && query.sort === 'cited') nextQuery.sort = 'relevance';
			if (!nextQuery.q && nextQuery.sort === 'relevance') nextQuery.sort = 'cited';
		}
		void goto(queryHref('/newsmix', nextQuery), { replace, reset: false });
	}

	// The list follows the typing once it pauses.
	$effect(() => {
		const wanted = search.trim();
		if (wanted === untrack(() => query.q)) return;
		const timer = setTimeout(() => apply({ q: wanted }, true), 220);
		return () => clearTimeout(timer);
	});

	function reset() {
		search = '';
		void goto('/newsmix', { reset: false });
	}

	async function loadMore() {
		if (next === null || loadingMore) return;
		loadingMore = true;
		moreFailed = false;
		const forQuery = query;
		try {
			const params = queryParams(forQuery);
			params.set('offset', String(next));
			const response = await fetch(`/newsmix/api/channels?${params}`);
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const more = (await response.json()) as ChannelPage;
			// Ignore answers for a query that is no longer shown.
			if (forQuery !== query) return;
			const seen = new Set(items.map((item) => item.channelId));
			items = [...items, ...more.items.filter((item) => !seen.has(item.channelId))];
			next = more.next;
		} catch {
			moreFailed = true;
		} finally {
			loadingMore = false;
		}
	}

	/** Load the next page shortly before the end of the list comes into view. */
	function autoload(node: HTMLElement) {
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting) && !moreFailed) void loadMore();
			},
			{ rootMargin: '600px 0px' }
		);
		observer.observe(node);
		return () => observer.disconnect();
	}

	// The channels opened last. Names and pictures come from the index, never from storage.
	let recent = $state.raw<ChannelSummary[]>([]);
	onMount(async () => {
		trail.ensureLoaded();
		const refs = channelRefs(trail.entries);
		if (!refs.length) return;
		try {
			const params = new URLSearchParams({ ids: refs.join(',') });
			const response = await fetch(`/newsmix/api/channels?${params}`);
			if (response.ok) recent = ((await response.json()) as ChannelPage).items;
		} catch {
			// A shortcut only: the list works without it.
		}
	});
	onMount(() => {
		const media = matchMedia('(max-width: 63.999rem)');
		const sync = () => (narrow = media.matches);
		sync();
		media.addEventListener('change', sync);
		return () => media.removeEventListener('change', sync);
	});
	const offering = $derived(focused && narrow && recent.length > 0 && !search);

	$effect(() => {
		const box = offer;
		if (!box) return;
		const canPopover = 'showPopover' in box;
		if (!offering) {
			if (canPopover && box.matches(':popover-open')) box.hidePopover();
			return;
		}
		if (canPopover && !box.matches(':popover-open')) box.showPopover();
		if (typeof CSS !== 'undefined' && CSS.supports('position-anchor: --nm-search')) return;
		const place = () => {
			const rect = searchBox?.getBoundingClientRect();
			if (!rect) return;
			box.style.left = `${Math.max(8, rect.left)}px`;
			box.style.top = `${rect.bottom + 6}px`;
			box.style.width = `${Math.max(0, Math.min(rect.width, innerWidth - 16))}px`;
		};
		place();
		window.addEventListener('resize', place);
		window.addEventListener('scroll', place, true);
		return () => {
			window.removeEventListener('resize', place);
			window.removeEventListener('scroll', place, true);
		};
	});

	$effect(() => shortcuts.register([{ keys: ['R'], label: m.nmKeyRandom }]));
	function onkeydown(event: KeyboardEvent) {
		// An open card listens for its own "R".
		if (drawing || pageKey(event) !== 'r') return;
		event.preventDefault();
		drawing = true;
	}
</script>

<svelte:window {onkeydown} />

<SeoHead title={m.nmIndexTitle()} description={m.nmIndexDescription()} path="/newsmix" />

<PageHeader title={m.nmIndexHeading()}>
	{#if data.channelCount}
		<p class="mt-2 max-w-[68ch] text-base leading-relaxed text-muted [text-wrap:pretty]">
			{m.nmIndexSpan({
				channels: full(data.channelCount, locale),
				countries: full(data.facets.regions.length, locale),
				languages: full(data.facets.languages.length, locale)
			})}
		</p>
	{/if}
	<div class="mt-4 flex gap-2 [grid-area:deeds]">
		<button
			type="button"
			class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
			aria-pressed={drawing}
			disabled={data.page.total === 0}
			onclick={() => (drawing = !drawing)}
		>
			<IconDices class="size-4" aria-hidden="true" />
			<span class="max-sm:sr-only">{m.nmSurprise()}</span>
		</button>
		<a
			href="/newsmix/channel/new"
			class="btn btn-primary h-auto min-h-11 flex-none rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
		>
			<IconPlus class="size-4" aria-hidden="true" />
			<span class="max-sm:hidden">{m.nmAddChannel()}</span>
			<span class="sm:hidden">{m.nmAddChannelShort()}</span>
		</a>
	</div>
</PageHeader>

<div class="grid gap-6 lg:grid-cols-[14.5rem_minmax(0,1fr)]">
	{#if data.facets.regions.length || narrowed}
		<aside
			class="hidden sticky top-[var(--sticky-top)] max-h-[calc(100dvh-var(--site-header)-2*var(--sticky-gap))] overflow-y-auto overscroll-contain [scrollbar-width:thin] lg:grid lg:content-start lg:gap-[1.1rem] lg:pb-4"
		>
			<ChannelFilters facets={data.facets} {query} href={address} />
			{#if recent.length}<RecentChannels channels={recent} />{/if}
		</aside>
	{/if}

	<div class="min-w-0">
		<form
			bind:this={searchBox}
			method="GET"
			action="/newsmix"
			role="search"
			class="sticky top-[var(--sticky-top)] z-20 mb-3 [anchor-name:--nm-search]"
			onfocusin={() => (focused = true)}
			onfocusout={(event) => {
				const next = event.relatedTarget;
				if (!(next instanceof Node) || !event.currentTarget.contains(next)) focused = false;
			}}
			onsubmit={(event) => {
				event.preventDefault();
				apply({ q: search.trim() });
			}}
		>
			<SearchField
				bind:value={search}
				bind:input
				name="q"
				enterkeyhint="search"
				label={m.nmSearchPlaceholder()}
				found={query.q ? full(data.page.total, locale) : undefined}
				onkeydown={(event) => {
					if (event.key !== 'ArrowDown') return;
					event.preventDefault();
					rows?.step(1);
				}}
			/>
			{#if query.region}<input type="hidden" name="region" value={query.region} />{/if}
			{#if query.lang}<input type="hidden" name="lang" value={query.lang} />{/if}
			{#if query.kind}<input type="hidden" name="kind" value={query.kind} />{/if}
			{#if query.official}<input type="hidden" name="official" value="1" />{/if}
			{#if recent.length}
				<div
					bind:this={offer}
					class={[
						'fixed inset-auto m-0 max-h-[calc(100dvh-var(--sticky-top)-5rem)] max-w-[calc(100vw-1rem)] overflow-y-auto rounded-2xl border border-line bg-card px-2 pt-[0.7rem] pb-2 shadow-[0_18px_50px_-20px_rgb(0_0_0/0.55)] [left:anchor(left)] [position-anchor:--nm-search] [top:calc(anchor(bottom)+0.4rem)] [width:anchor-size(width)] [&:popover-open]:block',
						offering
							? '[@supports_not_selector(:popover-open)]:block'
							: '[@supports_not_selector(:popover-open)]:hidden'
					]}
					popover="manual"
				>
					<RecentChannels channels={recent} row />
				</div>
			{/if}
		</form>

		{#if countries.length > 2}
			<div class="mb-3 lg:hidden">
				<FilterChips
					options={countries}
					value={query.region}
					label={m.nmFilterRegion()}
					onpick={(id) => apply({ region: id === query.region ? '' : id })}
				/>
			</div>
		{/if}

		<div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
			<p
				aria-live="polite"
				class={['flex-[1_1_100%] text-muted sm:flex-1', !filtered && 'max-sm:sr-only']}
			>
				{filtered
					? m.nmResults({ count: full(data.page.total, locale) })
					: m.nmAllChannels({ count: full(data.page.total, locale) })}
			</p>
			<button
				type="button"
				class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5 lg:hidden"
				onclick={() => (filtersOpen = true)}
			>
				<IconSliders class="size-4" aria-hidden="true" />{m.nmFilterTitle()}
				{#if narrowed}<span
						class="grid h-5 min-w-5 place-items-center rounded-full bg-accent text-xs text-accent-ink"
						>{narrowed}</span
					>{/if}
			</button>
			<PairSwitch />
			<label class="min-w-0 flex-[1_0_8rem] sm:flex-none">
				<span class="sr-only">{m.nmSortLabel()}</span>
				<select
					class="min-h-11 w-full rounded-full border border-line bg-card px-4 text-sm font-bold text-strong hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
					value={query.sort}
					onchange={(event) => apply({ sort: event.currentTarget.value as Sort })}
				>
					{#each sorts as sort (sort.value)}
						<option value={sort.value}>{sort.label}</option>
					{/each}
				</select>
			</label>
		</div>

		{#if active.length}
			<ul class="mb-3 flex flex-wrap items-center gap-[0.4rem]">
				{#each active as item (item.label)}
					<li in:fade={{ duration: prefersReducedMotion.current ? 0 : 150 }}>
						<a
							href={item.href}
							data-sveltekit-reset="false"
							aria-label={m.nmFilterRemove({ name: item.label })}
							class="relative inline-flex min-h-8 items-center gap-[0.4rem] rounded-full bg-accent-soft pr-[0.6rem] pl-[0.8rem] text-[0.8rem] font-bold text-strong after:absolute after:inset-[-0.35rem_0] after:content-[''] hover:[background-color:color-mix(in_srgb,var(--accent)_28%,transparent)]"
							>{item.label}<IconX class="size-3.5" aria-hidden="true" /></a
						>
					</li>
				{/each}
				<li>
					<button
						type="button"
						class="min-h-11 px-2 text-[0.8rem] font-bold text-accent hover:underline"
						onclick={reset}>{m.nmFilterReset()}</button
					>
				</li>
			</ul>
		{/if}

		{#if drawing}<DrawnCard {query} onclose={() => (drawing = false)} />{/if}

		{#if data.loadError}
			<Notice text={m.nmLoadError()}>
				<button
					type="button"
					class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5 mt-2"
					onclick={() => refreshAll()}
				>
					{m.nmRetry()}
				</button>
			</Notice>
		{:else if items.length === 0}
			<div>
				<EmptyState
					icon={IconSearchX}
					title={m.nmEmptyTitle()}
					text={query.q ? m.nmEmptySearch({ query: query.q }) : m.nmEmptyFilter()}
				>
					<div class="mt-[0.8rem] flex flex-wrap justify-center gap-2">
						{#if data.unfiltered}
							<a
								class="btn btn-primary h-auto min-h-11 flex-none rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
								href={queryHref('/newsmix', {
									...query,
									region: '',
									lang: '',
									kind: '',
									official: false
								})}
								data-sveltekit-reset="false"
								>{m.nmWithoutFilters({ count: full(data.unfiltered, locale) })}</a
							>
						{/if}
						{#if filtered}
							<button
								type="button"
								class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
								onclick={reset}>{m.nmFilterReset()}</button
							>
						{/if}
						<a
							href="/newsmix/channel/new"
							class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
							>{m.nmAddChannel()}</a
						>
					</div>
				</EmptyState>
			</div>
			{#if data.near.length}
				<h2 class="mt-5 mb-2 text-[0.9rem] font-bold text-muted">{m.nmNear()}</h2>
				<ChannelRows channels={data.near} keys />
			{/if}
		{:else}
			<ChannelRows
				bind:this={rows}
				channels={items}
				sort={query.sort}
				marked={query.q}
				busy={updating}
				keys
			/>

			{#if next !== null}
				<div class="mt-4 grid justify-items-center gap-2 text-sm" {@attach autoload}>
					{#if moreFailed}<p>{m.nmLoadMoreFailed()}</p>{/if}
					<button
						type="button"
						class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
						onclick={loadMore}
						disabled={loadingMore}
					>
						{m.nmLoadMore({
							shown: full(items.length, locale),
							total: full(data.page.total, locale)
						})}
					</button>
				</div>
			{:else if items.length > 12}
				<p class="mt-4 text-center text-[0.8rem] text-muted">{m.nmEndOfList()}</p>
			{/if}
		{/if}
	</div>
</div>

<BottomSheet bind:open={filtersOpen} title={m.nmFilterTitle()}>
	{#snippet controls()}
		<button
			type="button"
			class="btn btn-primary h-auto min-h-11 flex-none rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5"
			onclick={() => (filtersOpen = false)}
		>
			{m.nmFilterShow({ count: full(data.page.total, locale) })}
		</button>
	{/snippet}
	<ChannelFilters facets={data.facets} {query} href={address} />
</BottomSheet>
