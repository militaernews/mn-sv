<script lang="ts">
	import IconActivity from '~icons/lucide/activity';
	import IconChartColumn from '~icons/lucide/chart-column';
	import IconUsers from '~icons/lucide/users';
	import IconGift from '~icons/lucide/gift';
	import IconBug from '~icons/lucide/bug';
	import IconGithub from '~icons/lucide/github';
	import SeoHead from '#lib/SeoHead.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import BarChart from '#lib/admin/BarChart.svelte';
	import Stat from '#lib/admin/Stat.svelte';
	import { t } from '#lib/admin/i18n.js';
	import { formatDateTime } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const servicesDown = $derived(
		data.services.ok ? data.services.data.filter((service) => !service.ok).length : null
	);
	const servicesTone = $derived(
		servicesDown === null ? 'warn' : servicesDown === 0 ? ('ok' as const) : ('bad' as const)
	);
	const percent = (value: number | null) => (value == null ? null : `${Math.round(value)}%`);
	const meterTone = (value: number | null) =>
		value == null ? undefined : value >= 90 ? 'bad' : value >= 75 ? 'warn' : 'ok';
</script>

<SeoHead title={m.adminOverviewTitle()} description={m.adminText()} path="/admin" />

<h1 class="text-2xl font-extrabold tracking-tight text-[var(--strong)] sm:text-3xl">
	{m.adminOverviewTitle()}
</h1>
<p class="mt-1 text-sm text-[var(--muted)]">
	{m.adminHealthChecked()}
	{formatDateTime(data.checkedAt)}
</p>

<div class="mt-5 grid gap-4 md:grid-cols-2">
	<AdminCard
		title={m.adminHealthServices()}
		icon={IconActivity}
		href="/admin/health"
		section={data.services}
	>
		{#snippet children(services)}
			<p class="flex items-center gap-2 text-sm font-bold" data-tone={servicesTone}>
				<span class="admin-dot" aria-hidden="true"></span>
				{servicesDown === 0
					? m.adminHealthAllUp()
					: m.adminHealthSomeDown({ down: servicesDown ?? 0, total: services.length })}
			</p>
			<ul class="mt-3 flex flex-wrap gap-2">
				{#each services as service (service.name)}
					<li class="admin-pill" data-tone={service.ok ? 'ok' : 'bad'}>
						{t(`adminHealthService${service.name.charAt(0).toUpperCase()}${service.name.slice(1)}`)}
						· {service.ok ? `${service.ms} ms` : m.adminHealthDown()}
					</li>
				{:else}
					<li class="admin-empty w-full">{m.adminHealthNoData()}</li>
				{/each}
			</ul>
			{#if data.health.ok}
				{const h = $derived(data.health.data)}
				<div class="mt-4 grid grid-cols-3 gap-2">
					{#each [[m.adminHealthCpu(), h.cpuPercent], [m.adminHealthMemory(), h.memoryPercent], [m.adminHealthDisk(), h.diskPercent]] as const as [label, value] (label)}
						<div>
							<span class="block truncate text-xs text-[var(--muted)]">{label}</span>
							<strong class="font-mono text-lg text-[var(--strong)]">{percent(value) ?? '—'}</strong
							>
							<div class="admin-meter mt-1" data-tone={meterTone(value)}>
								<span style:width="{Math.min(100, value ?? 0)}%"></span>
							</div>
						</div>
					{/each}
				</div>
				<p class="mt-3 text-xs text-[var(--muted)]">
					{m.adminHealthDb()}: <span class="font-mono">{h.dbPretty}</span> · {m.adminHealthConnections()}:
					<span class="font-mono">{h.connections}</span>
				</p>
			{:else}
				<p class="mt-4 text-xs text-[var(--muted)]">
					{m.adminHealthDb()}: {m.adminSectionUnavailable()} ({data.health.error})
				</p>
			{/if}
		{/snippet}
	</AdminCard>

	<AdminCard
		title={m.adminTelemetryTitle()}
		icon={IconChartColumn}
		description={m.adminTelemetryText()}
		href="/admin/usage"
		section={data.telemetry}
	>
		{#snippet children(tel)}
			<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
				<Stat label={m.adminTelemetryEvents()} value={tel.total} />
				<Stat label={m.adminTelemetryUsers()} value={tel.uniqueUsers} />
				<Stat label={m.adminOverviewLogins()} value={tel.logins} />
				<Stat label={m.adminTelemetryMcp()} value={tel.mcp.calls} />
			</div>
			<div class="mt-4">
				<BarChart
					series={tel.series}
					label={m.adminTelemetryDays()}
					unit={m.adminChartUnitEvents()}
					height={120}
				/>
			</div>
		{/snippet}
	</AdminCard>

	<AdminCard title={m.adminNavAccess()} icon={IconUsers} href="/admin/access">
		{#snippet children()}
			<div class="grid grid-cols-2 gap-2">
				{#if data.roles.ok}
					<Stat label={m.adminOverviewAdmins()} value={data.roles.data.admins} />
					<Stat label={m.adminOverviewEditors()} value={data.roles.data.editors} />
				{:else}
					<div class="admin-unavailable col-span-2" role="status">
						{m.adminRolesTitle()}: {m.adminSectionUnavailable()} ({data.roles.error})
					</div>
				{/if}
				{#if data.invites.ok}
					<Stat label={m.adminOverviewOpenInvites()} value={data.invites.data.open} />
					<Stat label={m.adminInvitesUsed()} value={data.invites.data.redeemed} />
				{:else}
					<div class="admin-unavailable col-span-2" role="status">
						{m.adminInvitesTitle()}: {m.adminSectionUnavailable()} ({data.invites.error})
					</div>
				{/if}
			</div>
		{/snippet}
	</AdminCard>

	<AdminCard title={m.adminNavGifts()} icon={IconGift} href="/admin/gifts">
		{#snippet children()}
			<div class="grid grid-cols-2 gap-2">
				<Stat
					label={m.adminOverviewGiftsCreated()}
					value={data.telemetry.ok ? data.telemetry.data.gifts : null}
					hint={m.adminOverviewLast14Days()}
				/>
				<Stat
					label={m.adminTelemetryExports()}
					value={data.telemetry.ok ? data.telemetry.data.mcp.exports : null}
				/>
			</div>
			<a class="admin-button mt-4 w-full sm:w-auto" href="/admin/gifts">{m.adminGiftsCreate()}</a>
		{/snippet}
	</AdminCard>

	<AdminCard
		title={m.adminErrorsTitle()}
		icon={IconBug}
		description={m.adminErrorsText()}
		href="/admin/health#errors"
	>
		{#snippet children()}
			{#if data.errors.length}
				<ul class="space-y-2 text-sm">
					{#each data.errors as entry, index (index)}
						<li class="min-w-0">
							<div class="flex flex-wrap items-center gap-2">
								<span class="admin-pill" data-tone="bad">{entry.status ?? entry.errorType}</span>
								<span class="font-semibold text-[var(--strong)]">{entry.context}</span>
								<span class="ml-auto font-mono text-xs text-[var(--muted)]">
									{formatDateTime(entry.at)}
								</span>
							</div>
							<p
								class="mt-0.5 truncate font-mono text-xs text-[var(--muted)]"
								title={entry.message}
							>
								{entry.route ? `${entry.route} · ` : ''}{entry.message}
							</p>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="admin-empty">{m.adminErrorsEmpty()}</p>
			{/if}
		{/snippet}
	</AdminCard>

	<AdminCard title={m.adminStatsTitle()} icon={IconGithub}>
		{#snippet children()}
			<div class="grid grid-cols-3 gap-2">
				{#if data.github.ok}
					<Stat label={m.adminStars()} value={data.github.data.stars} />
					<Stat label={m.adminForks()} value={data.github.data.forks} />
					<Stat label={m.adminIssues()} value={data.github.data.issues} />
				{:else}
					<div class="admin-unavailable col-span-3" role="status">
						GitHub: {m.adminSectionUnavailable()} ({data.github.error})
					</div>
				{/if}
				<Stat label={m.adminChannels()} value={data.catalog.channels} />
				<Stat label={m.adminProjects()} value={data.catalog.projects} />
				<Stat label={m.adminDocs()} value={data.catalog.docs} />
			</div>
		{/snippet}
	</AdminCard>
</div>
