<script lang="ts">
	import { untrack } from 'svelte';
	import { navigating, page } from '$app/state';
	import IconChartColumn from '~icons/lucide/chart-column';
	import IconCompass from '~icons/lucide/compass';
	import IconInfo from '~icons/lucide/info';
	import IconList from '~icons/lucide/list';
	import IconMousePointerClick from '~icons/lucide/mouse-pointer-click';
	import IconShieldCheck from '~icons/lucide/shield-check';
	import IconUsers from '~icons/lucide/users-round';
	import SeoHead from '#lib/SeoHead.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import BarChart from '#lib/admin/BarChart.svelte';
	import EventHistory from '#lib/admin/EventHistory.svelte';
	import MeterList from '#lib/admin/MeterList.svelte';
	import PageHead from '#lib/admin/PageHead.svelte';
	import Stat from '#lib/admin/Stat.svelte';
	import { eventName, placeOf } from '#lib/admin/labels.js';
	import { roleLabel } from '#lib/admin/roles.js';
	import { USAGE_RANGES, usageRange } from '#lib/admin/section.js';
	import {
		change,
		cutAt,
		EVENT_CAP,
		kindRows,
		perDay,
		shareText,
		type KindRow
	} from '#lib/admin/usage.js';
	import { formatDate } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const locale = $derived(localeState.value);
	const tenths = (value: number) => full(Math.round(value * 10) / 10, locale);

	/** The period somebody has just asked for, until its figures are here. */
	const asked = $derived(
		navigating.to?.url.pathname === page.url.pathname ? navigating.to.url : null
	);
	const range = $derived(asked ? usageRange(asked.searchParams.get('days')) : data.days);

	let kind = $state(untrack(() => page.url.searchParams.get('kind') ?? 'all'));
	const link = (days: number) =>
		`?days=${days}${kind === 'all' ? '' : `&kind=${encodeURIComponent(kind)}`}`;

	/** The day somebody points at, in both charts. */
	let at = $state<number | null>(null);

	function changed({ change, fresh }: KindRow): string | undefined {
		if (fresh) return m.adminUsageNew();
		if (change === null) return undefined;
		const sign = change > 0 ? '+' : change < 0 ? '−' : '±';
		return `${sign}${full(Math.abs(change), locale)} %`;
	}
</script>

<SeoHead title={m.adminNavUsage()} description={m.adminUsageText()} path="/admin/usage" />

<PageHead title={m.adminNavUsage()} text={m.adminUsageText()} at={data.checkedAt} />

<nav class="ranges" aria-label={m.adminUsageRange()}>
	{#each USAGE_RANGES as days (days)}
		<a
			href={link(days)}
			class="admin-button-quiet"
			aria-current={range === days ? 'true' : undefined}
			data-sveltekit-reset="false"
		>
			{m.adminUsageDays({ days })}
		</a>
	{/each}
</nav>

<div class={['figures', asked && 'is-waiting']} aria-busy={asked !== null}>
	<AdminCard
		title={m.adminUsageActivity()}
		icon={IconChartColumn}
		description={data.usage.ok && data.usage.data.before
			? m.adminUsageCompared({ days: data.days })
			: m.adminUsageLast({ days: data.days })}
		section={data.usage}
		class="lg:col-span-2"
	>
		{#snippet children(usage)}
			{const { before } = $derived(usage)}
			{const opens = $derived(new Map(usage.byKind).get('app_open') ?? 0)}
			{const peak = $derived(
				usage.series.reduce((most, day) => (day.count > most.count ? day : most), {
					date: '',
					count: 0
				})
			)}
			{const cut = $derived(cutAt(usage))}
			{const series = $derived(cut ? usage.series.filter(({ date }) => date >= cut) : usage.series)}
			{const users = $derived(perDay(series))}
			<!-- The first day that is left has only a part of its events. -->
			{const complete = $derived(USAGE_RANGES.findLast((days) => days < series.length))}
			{#if cut}
				<p class="cut">
					<IconInfo class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
					<span>
						{m.adminUsageCut({ count: full(EVENT_CAP, locale), date: formatDate(cut) })}
						{#if complete}
							<a href={link(complete)}>{m.adminUsageComplete({ days: complete })}</a>
						{/if}
					</span>
				</p>
			{/if}
			<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
				<Stat
					label={m.adminTelemetryEvents()}
					value={usage.total}
					change={change(usage.total, before?.events)}
				/>
				<Stat
					label={m.adminTelemetryAppOpen()}
					value={opens}
					change={change(opens, before?.byKind.app_open)}
				/>
				<Stat label={m.adminTelemetryUsers()} value={usage.uniqueUsers} href="/admin/users" />
				<Stat
					label={m.adminUsageUsersPerDay()}
					value={tenths(users)}
					change={change(users, before?.usersPerDay)}
				/>
				<Stat
					label={m.adminTelemetryPerUser()}
					value={usage.uniqueUsers ? tenths(usage.total / usage.uniqueUsers) : null}
				/>
				<Stat
					label={m.adminTelemetryPeakDay()}
					value={peak.count || null}
					hint={peak.date ? formatDate(peak.date) : undefined}
				/>
			</div>
			{#if usage.total}
				<h3 class="heading">{m.adminTelemetryDays()}</h3>
				<BarChart {series} label={m.adminTelemetryDays()} unit={m.adminTelemetryEvents()} bind:at />
				<h3 class="heading">{m.adminTelemetryUsersDay()}</h3>
				<BarChart
					series={series.map(({ date, users }) => ({ date, count: users }))}
					label={m.adminTelemetryUsersDay()}
					unit={m.adminTelemetryUsers()}
					height={96}
					bind:at
				/>
			{:else}
				<p class="admin-empty mt-4">
					{m.adminUsageNone()}
					{#if data.days < 90}
						<a class="admin-link" href={link(90)}>{m.adminUsageDays({ days: 90 })}</a>
					{/if}
				</p>
			{/if}
		{/snippet}
	</AdminCard>

	{#if data.usage.ok && data.usage.data.total}
		{const usage = $derived(data.usage.data)}
		{const share = $derived((count: number) => shareText(count, usage.total, locale))}

		<div class="column">
			<AdminCard
				title={m.adminTelemetryFunnel()}
				icon={IconMousePointerClick}
				description={usage.before ? m.adminUsageCompared({ days: data.days }) : undefined}
			>
				{#snippet children()}
					<MeterList
						show={14}
						items={kindRows(usage).map((row) => ({
							key: row.kind,
							label: eventName(row.kind),
							value: row.count,
							note: changed(row)
						}))}
					/>
				{/snippet}
			</AdminCard>
			<AdminCard
				title={m.adminTelemetryByRole()}
				icon={IconShieldCheck}
				description={m.adminUsageShareText()}
			>
				{#snippet children()}
					<MeterList
						items={usage.byRole.map(([role, count]) => ({
							key: role,
							label: roleLabel(role),
							value: count,
							note: share(count)
						}))}
					/>
				{/snippet}
			</AdminCard>
		</div>
		<div class="column">
			<AdminCard
				title={m.adminTelemetryByTarget()}
				icon={IconCompass}
				description={m.adminUsageShareText()}
			>
				{#snippet children()}
					<MeterList
						items={usage.byTarget
							.filter(([target]) => target)
							.map(([target, count]) => {
								const { text, href } = placeOf(target);
								return { key: target, label: text, href, value: count, note: share(count) };
							})}
					/>
				{/snippet}
			</AdminCard>
			<AdminCard
				title={m.adminTelemetryByUid()}
				icon={IconUsers}
				description={m.adminUsageActiveText()}
				id="active-users"
			>
				{#snippet children()}
					{#if usage.byUid.length}
						<MeterList
							show={10}
							items={usage.byUid.map(({ uid, role, count }) => ({
								key: String(uid),
								label: usage.people[uid] ?? `#${uid}`,
								hint: roleLabel(role),
								href: `/admin/users/${uid}`,
								value: count,
								note: share(count)
							}))}
						/>
					{:else}
						<p class="admin-empty">{m.adminUsageNobody()}</p>
					{/if}
				{/snippet}
			</AdminCard>
		</div>

		<AdminCard
			title={m.adminTelemetryRecent()}
			icon={IconList}
			description={m.adminUsageRecentText({ count: usage.recent.length })}
			id="recent-events"
			class="lg:col-span-2"
		>
			{#snippet children()}
				<EventHistory events={usage.recent} people={usage.people} now={data.checkedAt} bind:kind />
			{/snippet}
		</AdminCard>
	{/if}
</div>

<style>
	.ranges {
		display: flex;
		gap: 0.375rem;
		margin-bottom: 1rem;
	}
	.figures,
	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1rem;
	}
	.figures {
		transition: opacity 160ms ease;
	}
	/* The old figures stay readable until the new ones are here. */
	.is-waiting {
		opacity: 0.55;
	}
	.heading {
		margin: 1.75rem 0 0.75rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
	}
	.cut {
		display: flex;
		gap: 0.5rem;
		margin-bottom: 0.875rem;
		border-radius: 0.75rem;
		background: color-mix(in oklab, var(--color-warning) 14%, var(--card));
		padding: 0.625rem 0.875rem;
		font-size: 0.8125rem;
		text-wrap: pretty;
		color: var(--ink);
	}
	.cut a {
		font-weight: 700;
		text-decoration: underline;
		text-underline-offset: 3px;
		color: var(--accent);
	}
	@media (width < 40rem) {
		.ranges {
			display: grid;
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
		.ranges a {
			justify-content: center;
			padding-inline: 0.25rem;
		}
	}
	@media (width >= 64rem) {
		.figures {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.figures {
			transition: none;
		}
	}
</style>
