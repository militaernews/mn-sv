<script lang="ts">
	import { afterNavigate, goto, refreshAll } from '$app/navigation';
	import { navigating } from '$app/state';
	import { untrack } from 'svelte';
	import IconSearch from '~icons/lucide/search';
	import IconX from '~icons/lucide/x';
	import IconPlus from '~icons/lucide/plus';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import IconSearchX from '~icons/lucide/search-x';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import ChannelCard from '#lib/newsmix/components/ChannelCard.svelte';
	import { full } from '#lib/newsmix/format.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import {
		isFiltered,
		queryHref,
		queryParams,
		type ChannelQuery,
		type Sort
	} from '#lib/newsmix/query.js';
	import type { ChannelPage } from '#lib/newsmix/types.js';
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
	let timer: ReturnType<typeof setTimeout> | undefined;

	// Back/forward and links change the URL without typing: mirror it.
	afterNavigate(({ type }) => {
		if (type !== 'goto') search = data.query.q;
	});

	const updating = $derived(navigating.to?.url.pathname === '/newsmix');
	const filtered = $derived(isFiltered(query));
	const sorts = $derived<{ value: Sort; label: string }[]>([
		...(query.q ? [{ value: 'relevance' as const, label: m.nmSortRelevance() }] : []),
		{ value: 'cited', label: m.nmSortCited() },
		{ value: 'posts', label: m.nmSortPosts() },
		{ value: 'name', label: m.nmSortName() }
	]);
	const topRegions = $derived(data.regions.slice(0, 8));

	function apply(patch: Partial<ChannelQuery>, replace = false) {
		const nextQuery = { ...query, ...patch };
		// A new search ranks by relevance unless a sort was chosen explicitly.
		if ('q' in patch && !('sort' in patch)) {
			if (nextQuery.q && !query.q && query.sort === 'cited') nextQuery.sort = 'relevance';
			if (!nextQuery.q && nextQuery.sort === 'relevance') nextQuery.sort = 'cited';
		}
		void goto(queryHref('/newsmix', nextQuery), {
			replace,
			reset: false
		});
	}

	function onInput() {
		clearTimeout(timer);
		timer = setTimeout(() => {
			if (search.trim() !== query.q) apply({ q: search.trim() }, true);
		}, 250);
	}

	function clearSearch() {
		search = '';
		clearTimeout(timer);
		apply({ q: '' });
		input?.focus();
	}

	function reset() {
		search = '';
		clearTimeout(timer);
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
		return { destroy: () => observer.disconnect() };
	}

	function onKey(event: KeyboardEvent) {
		const target = event.target as HTMLElement | null;
		if (event.key !== '/' || target?.closest('input, textarea, select, [contenteditable]')) return;
		event.preventDefault();
		input?.focus();
	}
</script>

<svelte:window onkeydown={onKey} />

<SeoHead title={m.nmIndexTitle()} description={m.nmIndexDescription()} path="/newsmix" />

<header class="mb-3 flex items-center justify-between gap-3 sm:mb-4 sm:items-end">
	<div class="min-w-0">
		<h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">{m.nmIndexHeading()}</h1>
		<!-- Phones show the same count in the results line below. -->
		<p class="mt-1 hidden text-sm text-base-content/60 sm:block">
			{m.nmIndexLead({ count: full(data.channelCount, locale) })}
		</p>
	</div>
	<a href="/newsmix/channel/new" class="btn btn-md btn-primary shrink-0 rounded-full">
		<IconPlus class="size-4" aria-hidden="true" />
		<span class="hidden sm:inline">{m.nmAddChannel()}</span>
		<span class="sm:hidden">{m.nmAddChannelShort()}</span>
	</a>
</header>

<form
	method="GET"
	action="/newsmix"
	role="search"
	class="sticky top-[calc(var(--site-header,0px)+0.5rem)] z-20 mb-3"
	onsubmit={(event) => {
		event.preventDefault();
		clearTimeout(timer);
		apply({ q: search.trim() });
	}}
>
	<label class="relative block">
		<span class="sr-only">{m.nmSearchLabel()}</span>
		<IconSearch
			class="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-base-content/40"
			aria-hidden="true"
		/>
		<input
			bind:this={input}
			bind:value={search}
			oninput={onInput}
			type="search"
			name="q"
			autocomplete="off"
			enterkeyhint="search"
			placeholder={m.nmSearchPlaceholder()}
			class="h-12 w-full rounded-full border border-base-300 bg-base-100 pr-12 pl-12 text-base shadow-sm transition-colors outline-none placeholder:text-base-content/40 focus:border-primary [&::-webkit-search-cancel-button]:hidden"
		/>
		{#if search}
			<button
				type="button"
				class="btn btn-circle btn-ghost btn-sm absolute top-1/2 right-1.5 -translate-y-1/2"
				aria-label={m.nmSearchClear()}
				onclick={clearSearch}
			>
				<IconX class="size-4" aria-hidden="true" />
			</button>
		{:else}
			<kbd
				class="pointer-events-none absolute top-1/2 right-4 kbd hidden -translate-y-1/2 kbd-sm sm:inline-flex"
				aria-hidden="true">/</kbd
			>
		{/if}
	</label>
	{#if query.region}<input type="hidden" name="region" value={query.region} />{/if}
	{#if query.lang}<input type="hidden" name="lang" value={query.lang} />{/if}
</form>

{#if topRegions.length > 1}
	<div
		class="-mx-4 mb-3 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
		role="group"
		aria-label={m.nmFilterRegion()}
	>
		<a
			href={queryHref('/newsmix', { ...query, region: '' })}
			data-sveltekit-reset="false"
			class="nm-chip"
			aria-current={!query.region ? 'true' : undefined}>{m.nmFilterAll()}</a
		>
		{#each topRegions as region (region.value)}
			{const flag = $derived(regionFlag(region.value))}
			<a
				href={queryHref('/newsmix', {
					...query,
					region: query.region === region.value ? '' : region.value
				})}
				data-sveltekit-reset="false"
				class="nm-chip"
				aria-current={query.region === region.value ? 'true' : undefined}
				title={regionName(region.value, locale)}
			>
				{#if flag}<span aria-hidden="true">{flag}</span>{/if}
				<span>{regionName(region.value, locale)}</span>
				<span class="font-mono text-xs opacity-60">{region.count}</span>
			</a>
		{/each}
	</div>
{/if}

<div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
	<p class="mr-auto text-base-content/70" aria-live="polite">
		{#if filtered}
			{m.nmResults({ count: full(data.page.total, locale) })}
		{:else}
			{m.nmAllChannels({ count: full(data.page.total, locale) })}
		{/if}
		{#if filtered}
			<button type="button" class="ml-1 link font-medium link-primary" onclick={reset}>
				{m.nmFilterReset()}
			</button>
		{/if}
	</p>
	{#if data.languages.length > 1}
		<label class="flex items-center gap-1.5">
			<span class="sr-only">{m.nmFilterLanguage()}</span>
			<select
				class="select h-9 w-auto rounded-full select-sm"
				value={query.lang}
				onchange={(event) => apply({ lang: event.currentTarget.value })}
			>
				<option value="">{m.nmFilterAllLanguages()}</option>
				{#each data.languages as language (language.value)}
					<option value={language.value}>{language.value} ({language.count})</option>
				{/each}
			</select>
		</label>
	{/if}
	<label class="flex items-center gap-1.5">
		<span class="sr-only">{m.nmSortLabel()}</span>
		<select
			class="select h-9 w-auto rounded-full select-sm"
			value={query.sort}
			onchange={(event) => apply({ sort: event.currentTarget.value as Sort })}
		>
			{#each sorts as sort (sort.value)}
				<option value={sort.value}>{sort.label}</option>
			{/each}
		</select>
	</label>
</div>

{#if data.loadError}
	<div role="alert" class="mb-4 alert rounded-box alert-warning">
		<IconCircleAlert class="size-5" aria-hidden="true" />
		<span class="text-sm">{m.nmLoadError()}</span>
		<button type="button" class="btn btn-ghost btn-sm" onclick={() => refreshAll()}>
			{m.nmRetry()}
		</button>
	</div>
{:else if items.length === 0}
	<div class="tg-panel px-6 py-10 text-center sm:py-14">
		<span
			class="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-base-300/60 text-base-content/50"
		>
			<IconSearchX class="size-7" aria-hidden="true" />
		</span>
		<h2 class="text-lg font-semibold">{m.nmEmptyTitle()}</h2>
		<p class="mx-auto mt-1 max-w-sm text-sm text-base-content/60">
			{query.q ? m.nmEmptySearch({ query: query.q }) : m.nmEmptyFilter()}
		</p>
		<div class="mt-5 flex flex-wrap justify-center gap-2">
			{#if filtered}
				<button type="button" class="btn btn-sm rounded-full" onclick={reset}>
					{m.nmFilterReset()}
				</button>
			{/if}
			<a href="/newsmix/channel/new" class="btn btn-primary btn-sm rounded-full">
				{m.nmAddChannel()}
			</a>
		</div>
	</div>
{:else}
	<div class="relative">
		<div
			class="nm-progress pointer-events-none absolute inset-x-6 -top-1 h-0.5 overflow-hidden rounded-full"
			class:invisible={!updating}
			aria-hidden="true"
		></div>
		<ul
			class="tg-panel divide-y divide-base-300/40 overflow-hidden transition-opacity duration-150"
			class:opacity-60={updating}
			aria-busy={updating}
		>
			{#each items as channel, index (channel.channelId)}
				<ChannelCard {channel} index={index % 40} />
			{/each}
		</ul>
	</div>

	{#if next !== null}
		<div class="mt-4 flex flex-col items-center gap-2" use:autoload>
			{#if moreFailed}
				<p class="text-sm text-error">{m.nmLoadMoreFailed()}</p>
			{/if}
			<button
				type="button"
				class="btn btn-sm rounded-full"
				onclick={loadMore}
				disabled={loadingMore}
			>
				{#if loadingMore}<span class="loading loading-xs loading-spinner"></span>{/if}
				{m.nmLoadMore({ shown: full(items.length, locale), total: full(data.page.total, locale) })}
			</button>
		</div>
	{:else if items.length > 12}
		<p class="mt-4 text-center text-xs text-base-content/50">{m.nmEndOfList()}</p>
	{/if}
{/if}

<style>
	.nm-chip {
		display: inline-flex;
		flex-shrink: 0;
		align-items: center;
		gap: 0.375rem;
		height: 2.25rem;
		padding: 0 0.875rem;
		border-radius: 999px;
		border: 1px solid color-mix(in oklab, var(--color-base-300) 70%, transparent);
		background: var(--color-base-200);
		font-size: 0.875rem;
		white-space: nowrap;
		transition:
			background-color 150ms ease,
			color 150ms ease,
			border-color 150ms ease;
	}
	.nm-chip:hover {
		border-color: var(--color-primary);
	}
	.nm-chip[aria-current='true'] {
		background: var(--color-primary);
		border-color: var(--color-primary);
		color: var(--color-primary-content);
	}
	.nm-progress::after {
		content: '';
		position: absolute;
		inset: 0;
		width: 40%;
		background: var(--color-primary);
		border-radius: inherit;
		animation: nm-progress 900ms ease-in-out infinite;
	}
	@keyframes nm-progress {
		from {
			transform: translateX(-100%);
		}
		to {
			transform: translateX(250%);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.nm-progress::after {
			animation: none;
			width: 100%;
			opacity: 0.5;
		}
		.nm-chip {
			transition: none;
		}
	}
</style>
