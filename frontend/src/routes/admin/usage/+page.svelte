<script lang="ts">
	import IconChartColumn from '~icons/lucide/chart-column';
	import IconList from '~icons/lucide/list';
	import IconUsers from '~icons/lucide/users-round';
	import SeoHead from '#lib/SeoHead.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import BarChart from '#lib/admin/BarChart.svelte';
	import Stat from '#lib/admin/Stat.svelte';
	import { USAGE_RANGES } from '#lib/admin/section.js';
	import { formatDate, formatDateTime } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<SeoHead title={m.adminTelemetryTitle()} description={m.adminUsageText()} path="/admin/usage" />

<div class="flex flex-wrap items-end justify-between gap-3">
	<div>
		<h1 class="text-2xl font-extrabold tracking-tight text-[var(--strong)] sm:text-3xl">
			{m.adminTelemetryTitle()}
		</h1>
		<p class="mt-1 text-sm text-[var(--muted)]">{m.adminUsageText()}</p>
	</div>
	<nav aria-label={m.adminUsageRange()} class="flex gap-1">
		{#each USAGE_RANGES as days (days)}
			<a
				href="?days={days}"
				class="admin-button-quiet"
				aria-current={data.days === days ? 'true' : undefined}
				data-sveltekit-reset="false"
			>
				{m.adminUsageDays({ days })}
			</a>
		{/each}
	</nav>
</div>

<div class="mt-5 space-y-4">
	<AdminCard
		title={m.adminTelemetryDays()}
		icon={IconChartColumn}
		description={m.adminUsageDays({ days: data.days })}
		section={data.telemetry}
	>
		{#snippet children(tel)}
			{const peak = $derived(
				tel.series.reduce((best, row) => (row.count > best.count ? row : best), {
					date: '',
					count: 0
				})
			)}
			{const avg = $derived(tel.series.length ? tel.total / tel.series.length : 0)}
			{const perUser = $derived(tel.uniqueUsers ? tel.total / tel.uniqueUsers : 0)}
			<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
				<Stat label={m.adminTelemetryEvents()} value={tel.total} />
				<Stat label={m.adminTelemetryUsers()} value={tel.uniqueUsers} />
				<Stat label={m.adminTelemetryMcp()} value={tel.mcp.calls} />
				<Stat label={m.adminTelemetryExports()} value={tel.mcp.exports} />
				<Stat label={m.adminTelemetryAvgDay()} value={avg.toFixed(1)} />
				<Stat
					label={m.adminTelemetryPeakDay()}
					value={peak.count}
					hint={peak.date ? formatDate(peak.date) : undefined}
				/>
				<Stat label={m.adminTelemetryPerUser()} value={perUser.toFixed(1)} />
			</div>
			<div class="mt-5">
				{#if tel.series.length}
					<BarChart
						series={tel.series}
						label={m.adminTelemetryDays()}
						unit={m.adminTelemetryEvents()}
					/>
				{:else}
					<p class="admin-empty">{m.adminEmpty()}</p>
				{/if}
			</div>

			<div class="mt-5">
				{#if tel.series.length}
					<BarChart
						series={tel.series.map((row) => ({ date: row.date, count: row.users }))}
						label={m.adminTelemetryUsersDay()}
						unit={m.adminTelemetryUsers()}
					/>
				{:else}
					<p class="admin-empty">{m.adminEmpty()}</p>
				{/if}
			</div>

			<div class="mt-6 grid gap-4 sm:grid-cols-3">
				{#each [[m.adminTelemetryByKind(), tel.byKind], [m.adminTelemetryByRole(), tel.byRole], [m.adminTelemetryByTarget(), tel.byTarget]] as const as [heading, rows] (heading)}
					{const top = $derived(Math.max(1, ...rows.map(([, count]) => count)))}
					<div class="min-w-0">
						<h3 class="text-sm font-bold text-[var(--strong)]">{heading}</h3>
						<ul class="mt-2 space-y-2 text-sm">
							{#each rows.slice(0, 10) as [key, count] (key)}
								{const share = $derived(
									Math.round(
										(count /
											Math.max(
												1,
												rows.reduce((sum, [, c]) => sum + c, 0)
											)) *
											100
									)
								)}
								<li>
									<div class="flex justify-between gap-3">
										<span class="truncate font-mono text-xs">{key || '—'}</span>
										<strong class="font-mono text-xs"
											>{count} <span class="text-[var(--muted)]">({share}%)</span></strong
										>
									</div>
									<div class="admin-meter mt-1 h-1!">
										<span style:width="{(count / top) * 100}%"></span>
									</div>
								</li>
							{:else}
								<li class="admin-empty">{m.adminEmpty()}</li>
							{/each}
						</ul>
					</div>
				{/each}
			</div>
		{/snippet}
	</AdminCard>

	<AdminCard
		title={m.adminTelemetryFunnel()}
		icon={IconChartColumn}
		description={m.adminUsageDays({ days: data.days })}
		section={data.telemetry}
	>
		{#snippet children(tel)}
			{const count = $derived((kind: string) => tel.byKind.find(([key]) => key === kind)?.[1] ?? 0)}
			<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
				<Stat label={m.adminTelemetryLogin()} value={count('login')} />
				<Stat label={m.adminTelemetryAppOpen()} value={count('app_open')} />
				<Stat label={m.adminTelemetryPurchase()} value={count('pass_purchase')} />
				<Stat label={m.adminTelemetryGift()} value={count('gift_redeem')} />
				<Stat label={m.adminTelemetryBrand()} value={count('brand_render')} />
				<Stat label={m.adminTelemetryMcp()} value={tel.mcp.calls} />
			</div>
		{/snippet}
	</AdminCard>

	<AdminCard
		title={m.adminTelemetryByUid()}
		icon={IconUsers}
		description={m.adminUsageDays({ days: data.days })}
		section={data.telemetry}
		id="active-users"
	>
		{#snippet children(tel)}
			{#if tel.byUid.length}
				<!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard users must be able to scroll the table) -->
				<div class="admin-table-wrap" tabindex="0" role="region" aria-labelledby="active-users">
					<table class="admin-table">
						<thead>
							<tr>
								<th scope="col">{m.adminTelemetryUid()}</th>
								<th scope="col">{m.adminTelemetryRole()}</th>
								<th scope="col">{m.adminTelemetryCount()}</th>
							</tr>
						</thead>
						<tbody>
							{#each tel.byUid as row (row.uid)}
								<tr>
									<td class="font-mono text-xs">{row.uid}</td>
									<td>{row.role}</td>
									<td>{row.count}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="admin-empty">{m.adminEmpty()}</p>
			{/if}
		{/snippet}
	</AdminCard>

	<AdminCard
		title={m.adminTelemetryRecent()}
		icon={IconList}
		section={data.telemetry}
		id="recent-events"
	>
		{#snippet children(tel)}
			{#if tel.recent.length}
				<!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard users must be able to scroll the table) -->
				<div class="admin-table-wrap" tabindex="0" role="region" aria-labelledby="recent-events">
					<table class="admin-table">
						<thead>
							<tr>
								<th scope="col">{m.adminTelemetryTime()}</th>
								<th scope="col">{m.adminTelemetryKind()}</th>
								<th scope="col">{m.adminTelemetryRole()}</th>
								<th scope="col">{m.adminTelemetryTarget()}</th>
								<th scope="col">UID</th>
							</tr>
						</thead>
						<tbody>
							{#each tel.recent as event, index (index)}
								<tr>
									<td class="font-mono text-xs whitespace-nowrap">{formatDateTime(event.at)}</td>
									<td class="whitespace-nowrap">{event.kind}</td>
									<td>{event.role}</td>
									<td class="max-w-64 truncate" title={event.target}>{event.target || '—'}</td>
									<td class="font-mono text-xs">{event.uid || '—'}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="admin-empty">{m.adminEmpty()}</p>
			{/if}
		{/snippet}
	</AdminCard>
</div>
