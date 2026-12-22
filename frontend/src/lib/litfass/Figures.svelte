<script lang="ts">
	/** Views, clicks and rewards: every measure on its own scale, one day marked in all of them. */
	import IconDownload from '~icons/lucide/download';
	import FilterChips from '#lib/FilterChips.svelte';
	import { formatDate } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { saveFile } from '#lib/saveFile.js';
	import { asCsv, change, titleOf, weekRhythm } from './adList.js';
	import { problem } from './api.js';
	import DayChart from './DayChart.svelte';
	import Failed from './Failed.svelte';
	import { t } from './i18n.js';
	import { PERIODS, type Manager, type Period } from './manager.svelte.js';
	import Ranking, { type Measure } from './Ranking.svelte';
	import type { Events } from './types.js';

	let { manager }: { manager: Manager } = $props();
	const locale = $derived(localeState.value);
	const stats = $derived(manager.stats.value);

	const number = $derived(new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }));
	const signed = $derived(
		new Intl.NumberFormat(locale, { maximumFractionDigits: 1, signDisplay: 'exceptZero' })
	);
	const percent = $derived(
		new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
	);

	const days = $derived(stats?.series.map(({ day }) => day) ?? []);
	/** The marked day; it starts with today, the last one. */
	let marked = $derived(days.length - 1);
	const day = $derived(stats?.series[marked]);

	const MEASURES: { id: keyof Events; label: () => string }[] = [
		{ id: 'view', label: m.litfassViewsSeries },
		{ id: 'click', label: m.litfassClicksSeries },
		{ id: 'reward', label: m.litfassRewardSeries }
	];
	const charts = $derived(
		// Only placements that reward a viewing count rewards.
		stats
			? MEASURES.filter(({ id }) => id !== 'reward' || stats.totals.reward + stats.previous.reward)
			: []
	);
	const compared = (id: keyof Events) => {
		const share = stats && change(stats.totals[id], stats.previous[id]);
		return share === null || share === undefined
			? m.litfassNothingBefore()
			: m.litfassAgainstBefore({ change: `${signed.format(share)} %`, days: String(stats!.days) });
	};
	const points = $derived(stats ? Math.round((stats.ctr - stats.previousCtr) * 10) / 10 : 0);

	const rhythm = $derived(stats && weekRhythm(stats.series));
	const weekday = (at: number) =>
		// 4 January 2026 was a Sunday.
		new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(
			Date.UTC(2026, 0, 4 + at)
		);

	let by = $state<Measure>('views');
	const adverts = $derived(
		(stats?.ads ?? []).map((row) => {
			const ad = manager.ads.value?.find(({ id }) => id === row.id);
			return {
				...row,
				name: (ad && titleOf(ad, locale)) || row.title,
				href: ad && `/litfass/ad/${row.id}`
			};
		})
	);

	const save = () =>
		saveFile(
			new Blob([asCsv(stats!.series)], { type: 'text/csv' }),
			`litfass-stats-${stats!.days}d.csv`
		);
</script>

<h2 class="sr-only">{m.litfassTabsStats()}</h2>
<div class="tools">
	<FilterChips
		label={m.litfassPeriod()}
		options={PERIODS.map((id) => ({
			id: String(id),
			label: { 7: m.litfassLast7, 30: m.litfassLast30, 90: m.litfassLast90 }[id]()
		}))}
		bind:value={() => String(manager.days), (next) => manager.setDays(Number(next) as Period)}
	/>
	{#if stats?.totals.view}
		<button type="button" class="lf-button" onclick={save}>
			<IconDownload class="size-4" aria-hidden="true" />{m.litfassExportCsv()}
		</button>
	{/if}
</div>

{#if manager.stats.failure}
	<Failed
		text={problem(manager.stats.failure, t)}
		busy={manager.stats.busy}
		retry={manager.stats.load}
	/>
{/if}
{#if stats && day && stats.totals.view}
	<div class={['figures', manager.stats.busy && 'is-old']} aria-busy={manager.stats.busy}>
		<p class="scope">
			{manager.me.value?.admin ? m.litfassScopeAll() : m.litfassScopeOwn()}
		</p>
		<div class="charts">
			{#each charts as { id, label } (id)}
				<section aria-labelledby="lf-chart-{id}">
					<h3 id="lf-chart-{id}">{label()}</h3>
					<p class="total">{number.format(stats.totals[id])}</p>
					<p class="change">{compared(id)}</p>
					<DayChart
						{days}
						values={stats.series.map((row) => row[id])}
						bind:at={marked}
						label={m.litfassPerDay({ measure: label() })}
						{locale}
						height={id === 'view' ? 190 : 150}
					/>
					<p class="read">
						{formatDate(day.day)} <strong>{number.format(day[id])}</strong>
					</p>
				</section>
			{/each}
			<section aria-labelledby="lf-chart-rate">
				<h3 id="lf-chart-rate">{m.litfassClickRate()}</h3>
				<p class="total">{percent.format(stats.ctr / 100)}</p>
				<p class="change">
					{stats.previous.view
						? m.litfassRateBefore({ points: signed.format(points), days: String(stats.days) })
						: m.litfassNothingBefore()}
				</p>
				<div class="dots" aria-hidden="true">
					{#each { length: 100 }, i (i)}<i class={[i < Math.round(stats.ctr) && 'is-on']}
						></i>{/each}
				</div>
				<p class="read">{m.litfassOfHundred({ count: number.format(stats.ctr) })}</p>
			</section>
		</div>
		<p class="note">
			{#if rhythm}
				{m.litfassRhythm({
					best: weekday(rhythm.best),
					high: number.format(Math.round(rhythm.high)),
					worst: weekday(rhythm.worst),
					low: number.format(Math.round(rhythm.low))
				})}
			{/if}
			{m.litfassChartNote()}
		</p>

		<div class="compare">
			<h3>{m.litfassCompareBy()}</h3>
			<FilterChips
				small
				label={m.litfassCompareBy()}
				options={[
					{ id: 'views' as const, label: m.litfassViewsSeries() },
					{ id: 'clicks' as const, label: m.litfassClicksSeries() },
					{ id: 'ctr' as const, label: m.litfassClickRate() }
				]}
				bind:value={by}
			/>
		</div>
		<div class="ranks">
			{#if adverts.length}
				<Ranking
					title={m.litfassTopCampaigns()}
					first={m.litfassTabsAds()}
					rows={adverts}
					{by}
					{locale}
				/>
			{/if}
			{#if stats.placements.length}
				<Ranking
					title={m.litfassPlacementsBreakdown()}
					first={m.litfassTabsPlacements()}
					rows={stats.placements}
					{by}
					{locale}
				/>
			{/if}
		</div>

		<details>
			<summary>{m.litfassDaily()}</summary>
			<table>
				<thead>
					<tr>
						<th scope="col">{m.litfassDay()}</th>
						{#each MEASURES as { id, label } (id)}<th scope="col">{label()}</th>{/each}
					</tr>
				</thead>
				<tbody>
					{#each stats.series.toReversed() as row (row.day)}
						<tr>
							<th scope="row">{formatDate(row.day)}</th>
							{#each MEASURES as { id } (id)}<td>{number.format(row[id])}</td>{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</details>
	</div>
{:else if stats}
	<div class="nothing">
		<p>{m.litfassNoViews({ days: String(stats.days) })}</p>
		<a class="lf-button" href="#placements">{m.litfassTabsPlacements()}</a>
	</div>
{:else if !manager.stats.failure}
	<div class="ghost" aria-busy="true" role="img" aria-label={m.litfassLoading()}></div>
{/if}

<style>
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin-bottom: 0.75rem;
	}
	.figures {
		transition: opacity 150ms ease;
	}
	/* The figures of the period before stay readable until the new ones are there. */
	.is-old {
		opacity: 0.55;
	}
	.scope,
	.note {
		max-width: 48rem;
		font-size: 0.85rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.charts {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
		margin: 0.6rem 0 0.75rem;
	}
	.charts section {
		min-width: 0;
		flex: 1 1 18rem;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.1rem;
	}
	.charts section:first-child {
		flex-basis: 100%;
	}
	h3 {
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--muted);
	}
	.total {
		font-size: 1.9rem;
		line-height: 1.15;
		font-weight: 800;
		letter-spacing: -0.01em;
		color: var(--strong);
	}
	.change {
		margin-bottom: 0.75rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.read {
		margin-top: 0.4rem;
		font-size: 0.85rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.read strong {
		margin-left: 0.4rem;
		font-size: 1rem;
		font-weight: 800;
		color: var(--strong);
	}
	/* A hundred views, and those that led to a click. */
	.dots {
		display: grid;
		max-width: 21rem;
		grid-template-columns: repeat(20, 1fr);
		gap: 0.3rem;
		padding: 0.6rem 0 0.4rem;
	}
	.dots i {
		aspect-ratio: 1;
		border-radius: 50%;
		background: color-mix(in srgb, var(--muted) 28%, transparent);
	}
	.dots .is-on {
		background: var(--accent);
	}
	.compare {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
		margin: 1.5rem 0 0.75rem;
	}
	.ranks {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
		align-items: start;
		gap: 1rem;
	}
	details {
		margin-top: 1rem;
	}
	summary {
		display: flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--accent);
	}
	table {
		width: 100%;
		max-width: 36rem;
		border-collapse: collapse;
		font-size: 0.875rem;
		font-variant-numeric: tabular-nums;
	}
	thead {
		color: var(--muted);
	}
	th,
	td {
		padding: 0.4rem 0.35rem;
		text-align: end;
	}
	th:first-child {
		text-align: start;
		font-weight: 600;
	}
	tbody tr {
		border-top: 1px solid var(--line);
	}
	.nothing {
		display: grid;
		justify-items: start;
		gap: 0.9rem;
		border: 1px dashed var(--line);
		border-radius: 1.25rem;
		padding: 1.25rem;
	}
	.ghost {
		height: 24rem;
		border-radius: 1.25rem;
		background: var(--bg-2);
	}
	@media (prefers-reduced-motion: no-preference) {
		.ghost {
			animation: breathe 1.4s ease-in-out infinite alternate;
		}
	}
	@keyframes breathe {
		to {
			opacity: 0.45;
		}
	}
</style>
