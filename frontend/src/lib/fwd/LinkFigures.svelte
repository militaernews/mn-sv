<script lang="ts">
	/** How often the links of the team are clicked: day by day, by link and the latest clicks. */
	import { ago } from '#lib/convert/time.js';
	import { formatDate, formatDateTime } from '#lib/date.js';
	import DayChart from '#lib/litfass/DayChart.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { change } from '#lib/litfass/adList.js';
	import { fillDays, maskAddress } from './links.js';
	import type { LinkStats } from './types.js';

	let { stats, locale }: { stats?: LinkStats; locale: string } = $props();

	const now = Date.now();
	const number = $derived(new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }));
	const signed = $derived(new Intl.NumberFormat(locale, { signDisplay: 'exceptZero' }));
	const days = $derived(fillDays(stats?.perDay ?? []));
	const sum = (rows: typeof days) => rows.reduce((total, row) => total + row.clicks, 0);
	const total = $derived(sum(days));
	const week = $derived(change(sum(days.slice(-7)), sum(days.slice(0, 7))));
	const best = $derived(days.reduce((a, b) => (b.clicks > a.clicks ? b : a)));
	let marked = $derived(days.length - 1);
	const most = $derived(Math.max(1, ...(stats?.top ?? []).map((row) => row.clicks)));
</script>

<section
	class="rounded-[1.25rem] border border-line bg-card p-[1.1rem]"
	aria-labelledby="fwd-clicks-title"
	aria-busy={!stats}
>
	<h2 id="fwd-clicks-title" class="text-[1.15rem] font-extrabold text-strong">{m.fwdStats()}</h2>
	<p class="text-[0.8rem] text-muted">{m.fwdStatsScope()}</p>
	{#if !stats}
		<div
			class="mt-3 h-64 animate-pulse rounded-[0.6rem] bg-page-2 motion-reduce:animate-none"
		></div>
	{:else if !stats.clicks}
		<p class="mt-3 text-[0.9rem]">{m.fwdNoClicksYet()}</p>
	{:else}
		<p class="mt-[0.6rem] text-[1.9rem] leading-[1.15] font-extrabold text-strong">
			{number.format(total)}
		</p>
		<p class="mb-3 text-[0.8rem] text-muted">
			{m.fwdLast14()}{week === null ? '' : `, ${signed.format(week)} % ${m.fwdVsPrevWeek()}`}
		</p>
		<DayChart
			days={days.map(({ day }) => day)}
			values={days.map(({ clicks }) => clicks)}
			bind:at={marked}
			label={m.fwdClicksPerDay()}
			{locale}
		/>
		<p class="mt-[0.4rem] text-[0.85rem] tabular-nums text-muted">
			{formatDate(days[marked].day)}
			<strong class="ml-[0.4rem] text-base font-extrabold text-strong"
				>{number.format(days[marked].clicks)}</strong
			>
		</p>
		<dl
			class="mt-[0.9rem] grid grid-cols-2 gap-x-4 gap-y-[0.6rem] border-t border-line pt-[0.9rem]"
		>
			<div>
				<dt class="text-xs text-muted">{m.fwdAvgPerDay()}</dt>
				<dd class="text-[1.05rem] font-extrabold text-strong">
					{number.format(total / days.length)}
				</dd>
			</div>
			<div>
				<dt class="text-xs text-muted">{m.fwdBusiestDay()}</dt>
				<dd class="text-[1.05rem] font-extrabold text-strong">
					{number.format(best.clicks)}
					<small class="text-xs font-medium text-muted">{formatDate(best.day)}</small>
				</dd>
			</div>
			<div>
				<dt class="text-xs text-muted">{m.fwdTotalClicks()}</dt>
				<dd class="text-[1.05rem] font-extrabold text-strong">{number.format(stats.clicks)}</dd>
			</div>
			<div>
				<dt class="text-xs text-muted">{m.fwdPerLink()}</dt>
				<dd class="text-[1.05rem] font-extrabold text-strong">
					{number.format(stats.links ? stats.clicks / stats.links : 0)}
					<small class="text-xs font-medium text-muted"
						>{m.fwdTotalLinks()}: {number.format(stats.links)}</small
					>
				</dd>
			</div>
		</dl>
		{#if stats.top.length}
			<h3 class="mt-[1.1rem] mb-[0.4rem] text-[0.9rem] font-extrabold text-strong">
				{m.fwdTopLinks()}
			</h3>
			<ol class="grid gap-[0.3rem]">
				{#each stats.top as row (row.id)}
					<li
						class="flex items-baseline justify-between gap-3 rounded-[0.6rem] [background:linear-gradient(to_right,var(--accent-soft)_calc(var(--share)_*_100%),var(--bg-2)_calc(var(--share)_*_100%))] px-[0.7rem] py-[0.4rem] text-[0.85rem]"
						style:--share={row.clicks / most}
					>
						<span class="min-w-0 [overflow-wrap:anywhere]" title={row.target}>{row.title}</span><b
							class="tabular-nums text-strong">{number.format(row.clicks)}</b
						>
					</li>
				{/each}
			</ol>
		{/if}
		{#if stats.recent.length}
			<h3 class="mt-[1.1rem] mb-[0.4rem] text-[0.9rem] font-extrabold text-strong">
				{m.fwdRecent()}
			</h3>
			<ul class="grid gap-[0.3rem]">
				{#each stats.recent.slice(0, 8) as click, i (i)}
					<li class="flex items-baseline justify-between gap-3 py-1 text-[0.85rem]">
						<span class="min-w-0 [overflow-wrap:anywhere]">
							{click.title}
							{#if click.address}<small class="block text-xs font-medium text-muted"
									>{maskAddress(click.address)}</small
								>{/if}
						</span>
						<time
							class="flex-none text-[0.775rem] text-muted"
							datetime={new Date(click.at).toISOString()}
							title={formatDateTime(click.at)}
						>
							{ago(click.at, now, locale)}
						</time>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</section>
