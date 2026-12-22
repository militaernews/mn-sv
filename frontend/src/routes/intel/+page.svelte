<script lang="ts">
	/** What Newsmix collects, by country: an explorable map, the countries the reader follows,
	 *  events that several channels reported, and the newest reports. */
	import { onMount, untrack } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import IconRefresh from '~icons/lucide/refresh-cw';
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

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 pt-9 pb-16 sm:px-6">
		<header class="opening">
			<div>
				<h1>{m.intelTitle()}</h1>
				<p class="i-lead">{m.intelLead()}</p>
			</div>
			<div class="live">
				<span class="flex items-center gap-2">
					<span class="beat" aria-hidden="true"></span>
					<span role="status">{m.intelUpdated({ time })}</span>
				</span>
				<button type="button" class="btn btn-outline" onclick={refresh} disabled={busy}>
					<IconRefresh class={['size-4', busy && 'motion-safe:animate-spin']} aria-hidden="true" />
					{m.feedRefresh()}
				</button>
			</div>
		</header>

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
				<h2 id="intel-collected" class="i-h2">{m.intelCollected()}</h2>
				<dl class="numbers">
					{#each reach as [label, value] (label)}
						<div>
							<dt>{label}</dt>
							<dd>{value}</dd>
						</div>
					{/each}
				</dl>
				<div class="parts">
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
							<h3 id="intel-untracked">{m.intelUntracked()}</h3>
							<p class="i-lead">{m.intelUntrackedText()}</p>
							<ul class="untracked">
								{#each overview.untracked.slice(0, 6) as row (row.channelId)}
									<li>
										{#if row.username}
											<a href="https://t.me/{row.username}" target="_blank" rel="noreferrer">
												{row.title}
											</a>
										{:else}
											<span>{row.title}</span>
										{/if}
										<small>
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
			<div class="failed" role="alert">
				<p>{m.intelEmpty()}</p>
				<button type="button" class="btn btn-outline" onclick={refresh} disabled={busy}>
					{m.errorRetry()}
				</button>
			</div>
		{/if}
	</main>
{/key}

<style>
	main :global(.i-h2) {
		font-family: var(--font-display);
		font-size: 1.3rem;
		font-weight: 800;
		letter-spacing: -0.01em;
		color: var(--strong);
	}
	main :global(.i-lead) {
		max-width: 44rem;
		margin-top: 0.3rem;
		font-size: 0.925rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.opening {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem 2rem;
	}
	.opening > div:first-child {
		flex: 1 1 24rem;
	}
	h1 {
		font-family: var(--font-display);
		font-size: clamp(1.9rem, 5vw, 2.5rem);
		font-weight: 800;
		letter-spacing: -0.02em;
		line-height: 1.1;
		color: var(--strong);
	}
	.live {
		display: flex;
		align-items: center;
		gap: 1rem;
		font-size: 0.85rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.beat {
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 999px;
		background: var(--accent);
	}
	.numbers {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr));
		gap: 0.75rem;
		margin-top: 0.9rem;
	}
	.numbers div {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.75rem 1rem;
	}
	dt {
		font-size: 0.8rem;
		color: var(--muted);
	}
	dd {
		font-size: 1.35rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.parts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
		gap: 1.75rem 2.5rem;
		margin-top: 1.75rem;
	}
	h3 {
		font-size: 0.95rem;
		font-weight: 800;
		color: var(--strong);
	}
	.untracked {
		margin-top: 0.6rem;
	}
	.untracked li {
		padding-block: 0.45rem;
		font-size: 0.9rem;
		overflow-wrap: anywhere;
	}
	.untracked li + li {
		border-top: 1px solid var(--line);
	}
	.untracked a,
	.untracked span {
		font-weight: 600;
		color: var(--strong);
	}
	.untracked a:hover {
		color: var(--accent);
	}
	.untracked small {
		display: block;
		font-size: 0.78rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.failed {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-top: 1.5rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1.1rem 1.25rem;
		font-size: 0.925rem;
		color: var(--ink);
	}
	@media (prefers-reduced-motion: no-preference) {
		.beat {
			animation: beat 2.4s ease-in-out infinite;
		}
	}
	@keyframes beat {
		50% {
			opacity: 0.35;
		}
	}
</style>
