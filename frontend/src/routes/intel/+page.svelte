<script lang="ts">
	/** What Newsmix collects, by country: an explorable map, the countries the reader follows,
	 *  events that several channels reported, and the newest reports. */
	import { onMount, untrack } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import IconRefresh from '~icons/lucide/refresh-cw';
	import PageHeader from '#lib/PageHeader.svelte';
	import PageShell from '#lib/PageShell.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import Explorer from '#lib/intel/Explorer.svelte';
	import Following from '#lib/intel/Following.svelte';
	import PaceChart from '#lib/intel/PaceChart.svelte';
	import Reports from '#lib/intel/Reports.svelte';
	import Shares from '#lib/intel/Shares.svelte';
	import Stories from '#lib/intel/Stories.svelte';
	import TopChannels from '#lib/intel/TopChannels.svelte';
	import { reportsOf } from '#lib/intel/reports.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { categoryLabel, isCategory, languageName } from '#lib/newsmix/analysis.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const locale = $derived(localeState.value);
	const overview = $derived(data.overview);
	const regions = $derived((overview?.regions ?? []).filter((region) => region.sources > 0));
	const reports = $derived(reportsOf(regions));

	/** Follows the clock, so that "3 minutes ago" stays true. */
	let now = $state(Date.now());
	let updated = $state(Date.now());
	let busy = $state(false);

	/** Reports that have come in while the page was open. */
	let fresh = $state.raw(new Set<string>());
	let known: Set<string> | null = null;
	$effect(() => {
		const keys = reports.map(({ key }) => key);
		untrack(() => {
			const before = known;
			const added = before ? keys.filter((key) => !before.has(key)) : [];
			if (added.length) fresh = new Set(added);
			known = new Set([...(before ?? []), ...keys]);
		});
	});
	const pulsing = $derived([
		...new Set(reports.filter(({ key }) => fresh.has(key)).map(({ region }) => region))
	]);

	async function refresh() {
		if (busy) return;
		busy = true;
		try {
			await invalidateAll();
			updated = now = Date.now();
		} finally {
			busy = false;
		}
	}
	onMount(() => {
		const timer = setInterval(() => {
			now = Date.now();
			// Refreshes itself, but not for a tab nobody is looking at.
			if (!document.hidden && now - updated > 59_000) void refresh();
		}, 20_000);
		return () => clearInterval(timer);
	});

	const time = $derived(
		new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(updated)
	);
	const reach = $derived(
		overview
			? [
					[m.intelActiveSources(), full(overview.sources.active, locale)],
					[m.intelPosts(), full(overview.posts.total, locale)],
					[m.intelForwarded(), full(overview.posts.forwarded, locale)],
					...(overview.reach.profiled
						? [[m.intelSubscribers(), full(overview.reach.subscribers, locale)]]
						: []),
					...(overview.reach.forwardShare != null
						? [[m.intelForwardShare(), `${Math.round(overview.reach.forwardShare * 100)} %`]]
						: [])
				]
			: []
	);
</script>

{#key localeState.value}
	<SeoHead title={m.intelTitle()} description={m.intelLead()} path="/intel" />

	<PageShell>
		<PageHeader title={m.intelTitle()} lead={m.intelLead()}>
			<div class="mt-4 flex items-center gap-4 text-[0.85rem] tabular-nums text-muted">
				<span class="flex items-center gap-2">
					<span
						class="size-[0.55rem] rounded-full bg-accent motion-safe:animate-[intel-beat_2.4s_ease-in-out_infinite]"
						aria-hidden="true"
					></span>
					<span role="status">{m.intelUpdated({ time })}</span>
				</span>
				<button
					type="button"
					class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					onclick={refresh}
					disabled={busy}
				>
					<IconRefresh class={['size-4', busy && 'motion-safe:animate-spin']} aria-hidden="true" />
					{m.feedRefresh()}
				</button>
			</div>
		</PageHeader>

		<div class="mt-6">
			<Explorer {regions} {now} fresh={pulsing} />
		</div>

		{#if overview}
			<div class="mt-10"><Following {regions} {now} /></div>

			{#if data.stories?.stories.length}
				<div class="mt-10"><Stories data={data.stories} {now} /></div>
			{/if}

			<div
				class="mt-10 grid grid-cols-1 gap-x-8 gap-y-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]"
			>
				<Reports {reports} {fresh} {now} />
				<div class="grid grid-cols-1 content-start gap-10">
					<PaceChart daily={overview.daily} {now} />
					<TopChannels recent={overview.topRecent} ever={overview.topAll} />
				</div>
			</div>

			<section class="mt-10" aria-labelledby="intel-collected">
				<h2
					id="intel-collected"
					class="[font-family:var(--font-display)] text-[1.3rem] font-extrabold tracking-[-0.01em] text-strong"
				>
					{m.intelCollected()}
				</h2>
				<dl class="mt-[0.9rem] grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3">
					{#each reach as [label, value] (label)}
						<div class="rounded-2xl border border-line bg-card px-4 py-3">
							<dt class="text-[0.8rem] text-muted">{label}</dt>
							<dd class="text-[1.35rem] font-extrabold tabular-nums text-strong">{value}</dd>
						</div>
					{/each}
				</dl>
				<div
					class="mt-7 grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-x-10 gap-y-7"
				>
					{#if overview.languages.length}
						<Shares
							id="intel-languages"
							title={m.intelLanguages()}
							rows={overview.languages.map(({ language, sources }) => ({
								label: language ? languageName(language, locale) : m.intelUnknown(),
								count: sources
							}))}
						/>
					{/if}
					{#if overview.categories?.length}
						<Shares
							id="intel-categories"
							title={m.intelCategories()}
							rows={overview.categories.map(({ category, sources }) => ({
								label: isCategory(category) ? categoryLabel(category) : m.intelUnknown(),
								count: sources
							}))}
						/>
					{/if}
					{#if overview.untracked.length}
						<section aria-labelledby="intel-untracked">
							<h3 id="intel-untracked" class="text-[0.95rem] font-extrabold text-strong">
								{m.intelUntracked()}
							</h3>
							<p class="mt-[0.3rem] max-w-[44rem] text-[0.925rem] leading-[1.5] text-muted">
								{m.intelUntrackedText()}
							</p>
							<ul class="mt-[0.6rem]">
								{#each overview.untracked.slice(0, 6) as row (row.channelId)}
									<li
										class="border-t border-line py-[0.45rem] text-[0.9rem] first:border-t-0 [overflow-wrap:anywhere]"
									>
										{#if row.username}
											<a
												class="font-semibold text-strong hover:text-accent"
												href="https://t.me/{row.username}"
												target="_blank"
												rel="noreferrer"
											>
												{row.title}
											</a>
										{:else}
											<span class="font-semibold text-strong">{row.title}</span>
										{/if}
										<small class="block text-[0.78rem] tabular-nums text-muted">
											{m.statsForwards()}: {full(row.forwards, locale)} · {m.intelMentions()}: {full(
												row.mentions,
												locale
											)}
										</small>
									</li>
								{/each}
							</ul>
						</section>
					{/if}
				</div>
			</section>
		{:else}
			<div
				class="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-card px-5 py-[1.1rem] text-[0.925rem] text-ink"
				role="alert"
			>
				<p>{m.intelEmpty()}</p>
				<button
					type="button"
					class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					onclick={refresh}
					disabled={busy}
				>
					{m.errorRetry()}
				</button>
			</div>
		{/if}
	</PageShell>
{/key}

<style>
	@keyframes -global-intel-beat {
		50% {
			opacity: 0.35;
		}
	}
</style>
