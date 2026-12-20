<script lang="ts">
	import IconActivity from '~icons/lucide/activity';
	import IconBug from '~icons/lucide/bug';
	import IconDatabase from '~icons/lucide/database';
	import IconServer from '~icons/lucide/server';
	import IconRefreshCw from '~icons/lucide/refresh-cw';
	import IconTriangleAlert from '~icons/lucide/triangle-alert';
	import { onMount } from 'svelte';
	import { refreshAll } from '$app/navigation';
	import SeoHead from '#lib/SeoHead.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import Stat from '#lib/admin/Stat.svelte';
	import { t } from '#lib/admin/i18n.js';
	import { formatDateTime } from '#lib/date.js';
	import { formatBytes, formatUptime } from '#lib/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const serviceLabel = (name: string) =>
		t(`adminHealthService${name.charAt(0).toUpperCase()}${name.slice(1)}`);
	const down = $derived(data.services.ok ? data.services.data.filter((s) => !s.ok).length : 0);
	const overall = $derived(
		!data.services.ok || data.services.data.length === 0
			? { tone: 'warn', text: m.adminHealthNoData() }
			: down === 0
				? { tone: 'ok', text: m.adminHealthAllUp() }
				: { tone: 'bad', text: m.adminHealthSomeDown({ down, total: data.services.data.length }) }
	);
	// Explain a backend outage instead of only showing dashes.
	const outage = $derived(
		data.health.ok || data.services.ok
			? null
			: !data.config.configured
				? m.adminHealthNoApiUrl()
				: !data.config.tokenConfigured
					? m.adminHealthNoToken()
					: m.adminHealthApiDown()
	);
	const host = $derived(data.health.ok ? data.health.data.host : null);
	const meters = $derived([
		{ label: m.adminHealthCpu(), percent: host?.cpuPercent ?? null, detail: '' },
		{
			label: m.adminHealthMemory(),
			percent: host?.memory?.percent ?? null,
			detail: host?.memory
				? `${formatBytes(host.memory.availableBytes)} ${m.adminHealthAvailable()}`
				: ''
		},
		{
			label: m.adminHealthDisk(),
			percent: host?.disk?.percent ?? null,
			detail: host?.disk ? `${formatBytes(host.disk.freeBytes)} ${m.adminHealthAvailable()}` : ''
		}
	]);
	const meterTone = (percent: number | null) =>
		percent == null ? undefined : percent >= 90 ? 'bad' : percent >= 75 ? 'warn' : 'ok';

	let refreshing = $state(false);
	async function refresh() {
		if (refreshing) return;
		refreshing = true;
		try {
			await refreshAll();
		} finally {
			refreshing = false;
		}
	}

	onMount(() => {
		const timer = setInterval(() => {
			if (document.visibilityState === 'visible') refresh();
		}, 30_000);
		return () => clearInterval(timer);
	});
</script>

<SeoHead title={m.adminHealthTitle()} description={m.adminHealthText()} path="/admin/health" />

<div class="flex flex-wrap items-end justify-between gap-3">
	<div>
		<h1 class="text-2xl font-extrabold tracking-tight text-[var(--strong)] sm:text-3xl">
			{m.adminHealthTitle()}
		</h1>
		<p class="mt-1 text-sm text-[var(--muted)]">{m.adminHealthText()}</p>
	</div>
	<button type="button" class="admin-button-quiet" onclick={refresh} disabled={refreshing}>
		<IconRefreshCw class="size-4 {refreshing ? 'animate-spin' : ''}" aria-hidden="true" />
		{m.adminHealthRefresh()}
	</button>
</div>

<div class="health-banner mt-5" data-tone={overall.tone} role="status" aria-live="polite">
	<span class="admin-dot" aria-hidden="true"></span>
	<strong>{overall.text}</strong>
	<span class="ml-auto text-xs opacity-80">
		{m.adminHealthChecked()}
		{formatDateTime(data.checkedAt)} · {m.adminHealthAutoRefresh()}
	</span>
</div>
{#if outage}
	<p class="mt-3 flex items-start gap-2 text-sm text-[var(--muted)]">
		<IconTriangleAlert class="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden="true" />
		{outage}
	</p>
{/if}

<div class="mt-4 grid gap-4 lg:grid-cols-2">
	<AdminCard
		title={m.adminHealthServices()}
		icon={IconActivity}
		section={data.services}
		id="services"
	>
		{#snippet children(services)}
			{#if services.length}
				<ul class="divide-y divide-[var(--line)]">
					{#each services as service (service.name)}
						<li class="flex items-center gap-3 py-2.5" data-tone={service.ok ? 'ok' : 'bad'}>
							<span class="admin-dot" aria-hidden="true"></span>
							<span class="font-semibold text-[var(--strong)]">{serviceLabel(service.name)}</span>
							<span class="ml-auto font-mono text-xs text-[var(--muted)]">
								{service.ok ? `${service.ms} ms` : (service.status ?? '—')}
							</span>
							<span class="admin-pill">
								{service.ok ? m.adminHealthUp() : m.adminHealthDown()}
							</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="admin-empty">{m.adminHealthNoData()}</p>
			{/if}
		{/snippet}
	</AdminCard>

	<AdminCard title={m.adminHealthServer()} icon={IconServer} section={data.health} id="server">
		{#snippet children()}
			<div class="grid grid-cols-2 gap-2">
				{#each meters as meter (meter.label)}
					<div class="admin-stat">
						<span class="text-xs font-semibold text-[var(--muted)]">{meter.label}</span>
						<strong class="mt-1 block font-mono text-2xl font-bold text-[var(--strong)]">
							{meter.percent == null ? '—' : `${Math.round(meter.percent)}%`}
						</strong>
						<div class="admin-meter mt-2" data-tone={meterTone(meter.percent)}>
							<span style:width="{Math.min(100, meter.percent ?? 0)}%"></span>
						</div>
						{#if meter.detail}<p class="mt-1.5 text-xs text-[var(--muted)]">{meter.detail}</p>{/if}
					</div>
				{/each}
				<Stat
					label={m.adminHealthUptime()}
					value={host?.uptimeSeconds == null ? null : formatUptime(host.uptimeSeconds)}
				/>
			</div>
		{/snippet}
	</AdminCard>

	<AdminCard title={m.adminHealthDb()} icon={IconDatabase} section={data.health} id="database">
		{#snippet children(health)}
			{const largest = $derived(Math.max(1, ...health.tables.map(([, bytes]) => bytes)))}
			<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
				<Stat label={m.adminHealthSize()} value={health.dbPretty} />
				<Stat label={m.adminHealthConnections()} value={health.connections} />
				<Stat
					label="PostgreSQL"
					value={health.postgresVersion.split(' on ')[0].split(',')[0].replace('PostgreSQL ', '')}
				/>
			</div>
			<h3 class="mt-5 text-sm font-bold text-[var(--strong)]">{m.adminHealthTables()}</h3>
			{#if health.tables.length}
				<ul class="mt-2 space-y-2">
					{#each health.tables as [name, bytes] (name)}
						<li>
							<div class="flex justify-between gap-3">
								<span class="truncate font-mono text-xs">{name}</span>
								<span class="shrink-0 font-mono text-xs text-[var(--muted)]"
									>{formatBytes(bytes)}</span
								>
							</div>
							<div class="admin-meter mt-1 h-1!">
								<span style:width="{(bytes / largest) * 100}%"></span>
							</div>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="admin-empty mt-2">{m.adminEmpty()}</p>
			{/if}
		{/snippet}
	</AdminCard>

	<AdminCard
		title={m.adminErrorsTitle()}
		icon={IconBug}
		description={m.adminErrorsText()}
		id="errors"
	>
		{#snippet children()}
			{#if data.errors.length}
				<!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard users must be able to scroll the table) -->
				<div class="admin-table-wrap" tabindex="0" role="region" aria-labelledby="errors">
					<table class="admin-table">
						<thead>
							<tr>
								<th scope="col">{m.adminTelemetryTime()}</th>
								<th scope="col">{m.adminErrorsStatus()}</th>
								<th scope="col">{m.adminErrorsWhere()}</th>
								<th scope="col">{m.adminErrorsMessage()}</th>
								<th scope="col">{m.adminErrorsRef()}</th>
							</tr>
						</thead>
						<tbody>
							{#each data.errors as entry, index (index)}
								<tr>
									<td class="font-mono text-xs whitespace-nowrap">{formatDateTime(entry.at)}</td>
									<td
										><span class="admin-pill" data-tone="bad"
											>{entry.status ?? entry.errorType}</span
										></td
									>
									<td class="text-xs">
										<span class="font-semibold">{entry.context}</span>
										{#if entry.route}<span class="block font-mono text-[var(--muted)]"
												>{entry.route}</span
											>{/if}
									</td>
									<td class="max-w-80 font-mono text-xs break-words">{entry.message}</td>
									<td class="font-mono text-xs">{entry.requestId}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="admin-empty">{m.adminErrorsEmpty()}</p>
			{/if}
		{/snippet}
	</AdminCard>
</div>

<style>
	.health-banner {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		padding: 0.875rem 1rem;
		border-radius: 1rem;
		border: 1px solid color-mix(in srgb, var(--tone) 40%, transparent);
		background: color-mix(in srgb, var(--tone) 10%, var(--card));
		color: var(--strong);
	}
</style>
