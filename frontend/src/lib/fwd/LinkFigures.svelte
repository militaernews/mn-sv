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

<section aria-labelledby="fwd-clicks-title" aria-busy={!stats}>
	<h2 id="fwd-clicks-title">{m.fwdStats()}</h2>
	<p class="scope">{m.fwdStatsScope()}</p>
	{#if !stats}
		<div class="ghost"></div>
	{:else if !stats.clicks}
		<p class="nothing">{m.fwdNoClicksYet()}</p>
	{:else}
		<p class="total">{number.format(total)}</p>
		<p class="change">
			{m.fwdLast14()}{week === null ? '' : `, ${signed.format(week)} % ${m.fwdVsPrevWeek()}`}
		</p>
		<DayChart
			days={days.map(({ day }) => day)}
			values={days.map(({ clicks }) => clicks)}
			bind:at={marked}
			label={m.fwdClicksPerDay()}
			{locale}
		/>
		<p class="read">
			{formatDate(days[marked].day)} <strong>{number.format(days[marked].clicks)}</strong>
		</p>
		<dl>
			<div>
				<dt>{m.fwdAvgPerDay()}</dt>
				<dd>{number.format(total / days.length)}</dd>
			</div>
			<div>
				<dt>{m.fwdBusiestDay()}</dt>
				<dd>{number.format(best.clicks)} <small>{formatDate(best.day)}</small></dd>
			</div>
			<div>
				<dt>{m.fwdTotalClicks()}</dt>
				<dd>{number.format(stats.clicks)}</dd>
			</div>
			<div>
				<dt>{m.fwdPerLink()}</dt>
				<dd>
					{number.format(stats.links ? stats.clicks / stats.links : 0)}
					<small>{m.fwdTotalLinks()}: {number.format(stats.links)}</small>
				</dd>
			</div>
		</dl>
		{#if stats.top.length}
			<h3>{m.fwdTopLinks()}</h3>
			<ol class="top">
				{#each stats.top as row (row.id)}
					<li style:--share={row.clicks / most}>
						<span title={row.target}>{row.title}</span><b>{number.format(row.clicks)}</b>
					</li>
				{/each}
			</ol>
		{/if}
		{#if stats.recent.length}
			<h3>{m.fwdRecent()}</h3>
			<ul class="recent">
				{#each stats.recent.slice(0, 8) as click, i (i)}
					<li>
						<span>
							{click.title}
							{#if click.address}<small>{maskAddress(click.address)}</small>{/if}
						</span>
						<time datetime={new Date(click.at).toISOString()} title={formatDateTime(click.at)}>
							{ago(click.at, now, locale)}
						</time>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</section>

<style>
	section {
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.1rem;
	}
	h2 {
		font-size: 1.15rem;
		font-weight: 800;
		color: var(--strong);
	}
	.scope,
	.change {
		font-size: 0.8rem;
		color: var(--muted);
	}
	.total {
		margin-top: 0.6rem;
		font-size: 1.9rem;
		line-height: 1.15;
		font-weight: 800;
		color: var(--strong);
	}
	.change {
		margin-bottom: 0.75rem;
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
	dl {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.6rem 1rem;
		margin-top: 0.9rem;
		border-top: 1px solid var(--line);
		padding-top: 0.9rem;
	}
	dt {
		font-size: 0.75rem;
		color: var(--muted);
	}
	dd {
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	small {
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--muted);
	}
	h3 {
		margin: 1.1rem 0 0.4rem;
		font-size: 0.9rem;
		font-weight: 800;
		color: var(--strong);
	}
	ol,
	ul {
		display: grid;
		gap: 0.3rem;
	}
	li {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.75rem;
		font-size: 0.85rem;
	}
	/* The bar behind a title is its share of the clicks of the first one. */
	.top li {
		border-radius: 0.6rem;
		background: linear-gradient(
			to right,
			var(--accent-soft) calc(var(--share) * 100%),
			var(--bg-2) calc(var(--share) * 100%)
		);
		padding: 0.4rem 0.7rem;
	}
	li span {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	li b {
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.recent li {
		padding: 0.25rem 0;
	}
	.recent small {
		display: block;
	}
	time {
		flex: none;
		font-size: 0.775rem;
		color: var(--muted);
	}
	.nothing {
		margin-top: 0.75rem;
		font-size: 0.9rem;
	}
	.ghost {
		height: 16rem;
		margin-top: 0.75rem;
		border-radius: 1rem;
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
