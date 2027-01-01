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
<div class="tools mb-3 flex flex-wrap items-center justify-between gap-3">
	<FilterChips
		label={m.litfassPeriod()}
		options={PERIODS.map((id) => ({
			id: String(id),
			label: { 7: m.litfassLast7, 30: m.litfassLast30, 90: m.litfassLast90 }[id]()
		}))}
		bind:value={() => String(manager.days), (next) => manager.setDays(Number(next) as Period)}
	/>
	{#if stats?.totals.view}
		<button
			type="button"
			class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
			onclick={save}
		>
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
	<div
		class={[
			'figures transition-opacity duration-[150ms] ease-[ease]',
			manager.stats.busy && 'is-old opacity-[0.55]'
		]}
		aria-busy={manager.stats.busy}
	>
		<p class="scope max-w-reading text-[0.85rem] leading-normal text-muted">
			{manager.me.value?.admin ? m.litfassScopeAll() : m.litfassScopeOwn()}
		</p>
		<div class="charts mx-0 mb-3 mt-[0.6rem] flex flex-wrap gap-4">
			{#each charts as { id, label } (id)}
				<section
					aria-labelledby="lf-chart-{id}"
					class="min-w-0 flex-[1_1_18rem] rounded-[1.25rem] border border-line bg-card p-[1.1rem] first:basis-full"
				>
					<h3 id="lf-chart-{id}" class="text-[0.9rem] font-bold text-muted">{label()}</h3>
					<p
						class="total text-[1.9rem] leading-[1.15] font-extrabold tracking-[-0.01em] text-strong"
					>
						{number.format(stats.totals[id])}
					</p>
					<p class="change mb-3 text-[0.8rem] text-muted">{compared(id)}</p>
					<DayChart
						{days}
						values={stats.series.map((row) => row[id])}
						bind:at={marked}
						label={m.litfassPerDay({ measure: label() })}
						{locale}
						height={id === 'view' ? 190 : 150}
					/>
					<p class="read mt-[0.4rem] text-[0.85rem] [font-variant-numeric:tabular-nums] text-muted">
						{formatDate(day.day)}
						<strong class="ml-[0.4rem] text-base font-extrabold text-strong"
							>{number.format(day[id])}</strong
						>
					</p>
				</section>
			{/each}
			<section
				aria-labelledby="lf-chart-rate"
				class="min-w-0 flex-[1_1_18rem] rounded-[1.25rem] border border-line bg-card p-[1.1rem] first:basis-full"
			>
				<h3 id="lf-chart-rate" class="text-[0.9rem] font-bold text-muted">
					{m.litfassClickRate()}
				</h3>
				<p class="total text-[1.9rem] leading-[1.15] font-extrabold tracking-[-0.01em] text-strong">
					{percent.format(stats.ctr / 100)}
				</p>
				<p class="change mb-3 text-[0.8rem] text-muted">
					{stats.previous.view
						? m.litfassRateBefore({ points: signed.format(points), days: String(stats.days) })
						: m.litfassNothingBefore()}
				</p>
				<div
					class="dots grid max-w-[21rem] grid-cols-[repeat(20,1fr)] gap-[0.3rem] pb-[0.4rem] pt-[0.6rem]"
					aria-hidden="true"
				>
					{#each { length: 100 }, i (i)}<i
							class={[
								i < Math.round(stats.ctr)
									? 'is-on bg-accent'
									: '[background:color-mix(in_srgb,var(--muted)_28%,transparent)]',
								'aspect-square rounded-full'
							]}
						></i>{/each}
				</div>
				<p class="read mt-[0.4rem] text-[0.85rem] [font-variant-numeric:tabular-nums] text-muted">
					{m.litfassOfHundred({ count: number.format(stats.ctr) })}
				</p>
			</section>
		</div>
		<p class="note max-w-reading text-[0.85rem] leading-normal text-muted">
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

		<div class="compare mt-6 mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
			<h3 class="text-[0.9rem] font-bold text-muted">{m.litfassCompareBy()}</h3>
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
		<div
			class="ranks grid items-start gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,24rem),1fr))]"
		>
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

		<details class="mt-4">
			<summary class="flex min-h-11 cursor-pointer items-center text-[0.9rem] font-bold text-accent"
				>{m.litfassDaily()}</summary
			>
			<table
				class="w-full max-w-[36rem] border-collapse text-[0.875rem] [font-variant-numeric:tabular-nums]"
			>
				<thead class="text-muted">
					<tr>
						<th scope="col" class="px-[0.35rem] py-[0.4rem] text-start font-semibold"
							>{m.litfassDay()}</th
						>
						{#each MEASURES as { id, label } (id)}<th
								scope="col"
								class="px-[0.35rem] py-[0.4rem] text-end">{label()}</th
							>{/each}
					</tr>
				</thead>
				<tbody>
					{#each stats.series.toReversed() as row (row.day)}
						<tr class="border-t border-line">
							<th scope="row" class="px-[0.35rem] py-[0.4rem] text-start font-semibold"
								>{formatDate(row.day)}</th
							>
							{#each MEASURES as { id } (id)}<td class="px-[0.35rem] py-[0.4rem] text-end"
									>{number.format(row[id])}</td
								>{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</details>
	</div>
{:else if stats}
	<div
		class="nothing grid justify-items-start gap-[0.9rem] rounded-[1.25rem] border border-dashed border-line p-5"
	>
		<p>{m.litfassNoViews({ days: String(stats.days) })}</p>
		<a
			class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
			href="#placements">{m.litfassTabsPlacements()}</a
		>
	</div>
{:else if !manager.stats.failure}
	<div
		class="ghost h-96 animate-pulse rounded-[1.25rem] bg-page-2 motion-reduce:animate-none"
		aria-busy="true"
		role="img"
		aria-label={m.litfassLoading()}
	></div>
{/if}
