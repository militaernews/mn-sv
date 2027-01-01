<script lang="ts">
	import { untrack } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import IconChevronLeft from '~icons/lucide/chevron-left';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconHistory from '~icons/lucide/history';
	import IconListTree from '~icons/lucide/list-tree';
	import IconRadar from '~icons/lucide/radar';
	import FilterChips from '#lib/FilterChips.svelte';
	import SearchField from '#lib/SearchField.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import CollectorCard from '#lib/admin/CollectorCard.svelte';
	import CollectorRuns from '#lib/admin/CollectorRuns.svelte';
	import CollectorSources from '#lib/admin/CollectorSources.svelte';
	import PageHead from '#lib/admin/PageHead.svelte';
	import SectionProblem from '#lib/admin/SectionProblem.svelte';
	import Stat from '#lib/admin/Stat.svelte';
	import { bestTarget, byNeed, freeSlots, postPace, sourcesHref } from '#lib/admin/collectors.js';
	import { askServer, followSearch, type Filters } from '#lib/admin/search.js';
	import type { AdminActionResult } from '#lib/admin/section.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const locale = $derived(localeState.value);
	const overview = $derived(data.overview.ok ? data.overview.data : null);
	const accounts = $derived(overview?.accounts ?? []);
	/** The clock of the server the figures come from. */
	const now = $derived(overview ? overview.now * 1000 : data.checkedAt);
	const today = $derived(new Date(now).toISOString().slice(0, 10));

	const best = $derived(bestTarget(accounts));
	const reporting = $derived(accounts.filter(({ healthy }) => healthy));
	const free = $derived(reporting.reduce((sum, one) => sum + (freeSlots(one) ?? 0), 0));
	const missing = $derived(
		accounts.reduce((sum, { status }) => sum + (status?.sourcesMissing ?? 0), 0)
	);
	const pace = $derived(postPace(accounts, today));

	/** The day somebody points at, in the charts of all accounts. */
	let at = $state<number | null>(null);

	const asked = $derived(data.filters);
	let query = $state(untrack(() => data.filters.q));
	let account = $state(untrack(() => data.filters.account));
	let active = $state(untrack(() => data.filters.active));
	// A link to the sources of an account, or the back button, brings its own search.
	afterNavigate(({ type }) => {
		if (type === 'link' || type === 'popstate') ({ q: query, account, active } = data.filters);
	});

	const typing = $derived(query.trim() !== asked.q);
	const waiting = $derived(typing || account !== asked.account || active !== asked.active);
	const loading = $derived(waiting || navigating.to?.url.pathname === page.url.pathname);
	const filters = $derived({
		q: [query.trim(), ''],
		account: [account, ''],
		active: [active, ''],
		// Another search starts on its first page.
		page: [waiting ? '0' : String(asked.page), '0']
	} satisfies Filters);
	$effect(() => followSearch(filters, waiting, typing ? 300 : 0));

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (waiting) void askServer(filters);
	}
	function reset() {
		query = account = active = '';
	}

	/** The numbers on the choices are for all sources, so a narrower search shows none. */
	const count = (value: number) => (query.trim() || active ? {} : { count: value });
	const owners = $derived([
		{ id: '', label: m.adminCollectorsAllAccounts() },
		...(overview?.unassigned || account === 'none'
			? [{ id: 'none', label: m.adminCollectorsNoAccount(), ...count(overview?.unassigned ?? 0) }]
			: []),
		...accounts.map(({ apiId, name, assigned }) => ({
			id: String(apiId),
			label: name,
			...count(assigned)
		}))
	]);
	const conditions = $derived([
		{ id: '', label: m.adminCollectorsAllStates() },
		{ id: '1', label: m.adminCollectorsOnlyActive() },
		{ id: '0', label: m.adminCollectorsOnlyInactive() }
	]);

	const pages = $derived(
		data.sources.ok
			? Math.max(1, Math.ceil(data.sources.data.total / data.sources.data.pageSize))
			: 1
	);
</script>

<SeoHead
	title={m.adminNavCollectors()}
	description={m.adminCollectorsText()}
	path="/admin/collectors"
/>

<PageHead title={m.adminNavCollectors()} text={m.adminCollectorsText()} at={data.checkedAt} />

{#if !data.overview.ok}
	<SectionProblem error={data.overview.error} name={m.adminCollectorsAccounts()} />
{:else}
	{const { runs, tables, unassigned } = $derived(data.overview.data)}
	<div class="grid grid-cols-[repeat(auto-fit,minmax(min(8.25rem,100%),1fr))] gap-3">
		<Stat
			label={m.adminCollectorsHealthy()}
			value={m.toolsCount({ count: reporting.length, total: accounts.length })}
		/>
		<Stat
			label={m.adminCollectorsFree()}
			value={free}
			hint={best && m.adminCollectorsMostRoom({ name: best.name })}
		/>
		<Stat
			label={m.nmSignalPostsPerDay()}
			value={Math.round(pace.perDay)}
			change={pace.change}
			hint={m.adminCollectorsWeek()}
		/>
		<Stat label={m.adminCollectorsMissing()} value={missing} />
		<Stat
			label={m.adminCollectorsNoAccount()}
			value={unassigned}
			href={unassigned
				? sourcesHref({ q: '', account: 'none', active: '', page: 0 }, 0)
				: undefined}
		/>
	</div>

	<section class="mt-6" aria-labelledby="accounts">
		<h2
			id="accounts"
			class="scroll-mt-[calc(var(--site-header)_+_1.25rem)] flex items-center gap-2 text-base font-extrabold text-strong"
		>
			<IconRadar class="size-5 shrink-0 text-accent" aria-hidden="true" />
			{m.adminCollectorsAccounts()}
		</h2>
		{#if !tables.status}
			<p class="mt-3 rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">
				{m.adminCollectorsNoStatus()}
			</p>
		{/if}
		{#if accounts.length === 0}
			<p class="mt-3 rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">
				{m.adminCollectorsNoAccounts()}
			</p>
		{:else}
			<ul class="mt-3 grid gap-4 md:grid-cols-2">
				{#each byNeed(accounts, today) as one (one.apiId)}
					<CollectorCard account={one} {best} {now} bind:at />
				{/each}
			</ul>
		{/if}
	</section>

	<AdminCard
		title={m.adminCollectorsRuns()}
		description={m.adminCollectorsRunsText()}
		icon={IconHistory}
		id="runs"
		class="mt-4"
	>
		{#snippet children()}
			<CollectorRuns {runs} {now} />
		{/snippet}
	</AdminCard>
{/if}

<AdminCard
	title={m.adminCollectorsSources()}
	description={m.adminCollectorsSourcesText()}
	icon={IconListTree}
	id="sources"
	class="mt-4"
>
	{#snippet children()}
		<!-- Without scripts the form asks the server for the search. -->
		<form method="GET" action="#sources" role="search" onsubmit={submit}>
			<input type="hidden" name="account" value={account} />
			<input type="hidden" name="active" value={active} />
			<SearchField
				bind:value={query}
				name="q"
				maxlength={100}
				label={m.adminCollectorsSearchHint()}
				found={waiting
					? m.geoSearching()
					: data.sources.ok
						? full(data.sources.data.total, locale)
						: undefined}
			/>
		</form>
		<div class="mt-3 grid gap-2">
			<FilterChips options={owners} bind:value={account} label={m.adminCollectorsAccount()} />
			<FilterChips
				options={conditions}
				bind:value={active}
				label={m.adminCollectorsState()}
				small
			/>
		</div>

		<div class="mt-4">
			{#if !data.sources.ok}
				<SectionProblem error={data.sources.error} />
			{:else}
				{const list = $derived(data.sources.data)}
				<p class="mb-2 text-xs text-muted" aria-live="polite">
					{loading ? m.geoSearching() : m.adminCollectorsCount({ count: full(list.total, locale) })}
				</p>
				{#if list.sources.length === 0}
					<div class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">
						<p>{m.adminCollectorsNoSources()}</p>
						<button
							type="button"
							class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 mt-3"
							onclick={reset}
						>
							{m.nmFilterReset()}
						</button>
					</div>
				{:else}
					<CollectorSources
						{list}
						{accounts}
						filters={asked}
						{now}
						{loading}
						result={form as AdminActionResult | null}
					/>
				{/if}

				{#if pages > 1}
					<nav
						class="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2"
						aria-label={m.adminCollectorsSources()}
					>
						{#if list.page > 0}
							<a
								class="btn h-auto min-h-11 justify-self-start rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
								rel="prev"
								href={sourcesHref(asked, list.page - 1)}
							>
								<IconChevronLeft class="size-4" aria-hidden="true" />
								{m.adminCollectorsPrevious()}
							</a>
						{/if}
						<span class="col-start-2 text-xs text-muted tabular-nums">
							{m.adminCollectorsPage({ page: list.page + 1, pages })}
						</span>
						{#if list.page + 1 < pages}
							<a
								class="btn h-auto min-h-11 col-start-3 justify-self-end rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
								rel="next"
								href={sourcesHref(asked, list.page + 1)}
							>
								{m.adminCollectorsNext()}
								<IconChevronRight class="size-4" aria-hidden="true" />
							</a>
						{/if}
					</nav>
				{/if}
			{/if}
		</div>
	{/snippet}
</AdminCard>
