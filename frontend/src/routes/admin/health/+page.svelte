<script lang="ts">
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconActivity from '~icons/lucide/activity';
	import IconDatabase from '~icons/lucide/database';
	import IconServer from '~icons/lucide/server';
	import IconRefreshCw from '~icons/lucide/refresh-cw';
	import IconTriangleAlert from '~icons/lucide/triangle-alert';
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { formatDateTime } from '#lib/date.js';
	import { formatBytes, formatUptime } from '#lib/format.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const serviceLabel: Record<string, () => string> = {
		data: m.adminHealthServiceData,
		viz: m.adminHealthServiceViz,
		tartar: m.adminHealthServiceTartar,
		mcp: m.adminHealthServiceMcp
	};

	const down = $derived(data.services?.filter((service) => !service.ok).length ?? 0);
	const overall = $derived(
		!data.services
			? { tone: 'warn', text: m.adminHealthNoData() }
			: down === 0
				? { tone: 'ok', text: m.adminHealthAllUp() }
				: {
						tone: 'bad',
						text: m.adminHealthSomeDown({ down, total: data.services.length })
					}
	);
	// Explain an empty page instead of showing dashes.
	const outage = $derived(
		data.health || data.services
			? null
			: !data.config.configured
				? m.adminHealthNoApiUrl()
				: !data.config.tokenConfigured
					? m.adminHealthNoToken()
					: m.adminHealthApiDown()
	);
	const host = $derived(data.health?.host);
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
	const largestTable = $derived(Math.max(1, ...(data.health?.tables.map(([, b]) => b) ?? [])));

	let refreshing = $state(false);
	async function refresh() {
		if (refreshing) return;
		refreshing = true;
		try {
			await invalidateAll();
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

	const meterTone = (percent: number | null) =>
		percent == null ? '' : percent >= 90 ? 'bad' : percent >= 75 ? 'warn' : 'ok';
</script>

{#key localeState.value}
	<SeoHead title={m.adminHealthTitle()} description={m.adminHealthText()} path="/admin/health" />

	<main class="mx-auto max-w-4xl px-4 py-10 sm:px-6">
		<a
			href="/admin"
			class="inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--accent)]"
		>
			<IconArrowLeft class="size-4" aria-hidden="true" />
			{m.adminTitle()}
		</a>

		<header class="mt-5 flex flex-wrap items-end justify-between gap-4">
			<div>
				<h1
					class="flex items-center gap-3 text-3xl font-extrabold tracking-tight text-[var(--strong)]"
				>
					<IconActivity class="size-7 text-[var(--accent)]" aria-hidden="true" />
					{m.adminHealthTitle()}
				</h1>
				<p class="mt-1 text-[var(--muted)]">{m.adminHealthText()}</p>
			</div>
			<button
				type="button"
				class="btn rounded-full btn-outline btn-sm"
				onclick={refresh}
				disabled={refreshing}
			>
				<IconRefreshCw class="size-4 {refreshing ? 'animate-spin' : ''}" aria-hidden="true" />
				{m.adminHealthRefresh()}
			</button>
		</header>

		<div class="banner mt-6" data-tone={overall.tone} role="status" aria-live="polite">
			<span class="dot" aria-hidden="true"></span>
			<strong>{overall.text}</strong>
			<span class="ml-auto text-xs opacity-80">
				{m.adminHealthChecked()}
				{formatDateTime(data.checkedAt)}
			</span>
		</div>
		{#if outage}
			<p class="mt-3 flex items-start gap-2 text-sm text-[var(--muted)]">
				<IconTriangleAlert class="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden="true" />
				{outage}
			</p>
		{/if}

		<section class="mt-8" aria-labelledby="services-heading">
			<h2 id="services-heading" class="section-title">{m.adminHealthServices()}</h2>
			<ul class="panel mt-3 divide-y divide-[var(--line)]">
				{#each data.services ?? [] as service (service.name)}
					<li class="flex items-center gap-3 px-4 py-3">
						<span class="dot" data-tone={service.ok ? 'ok' : 'bad'} aria-hidden="true"></span>
						<span class="font-semibold text-[var(--strong)]">
							{serviceLabel[service.name]?.() ?? service.name}
						</span>
						<span class="ml-auto font-mono text-xs text-[var(--muted)]">
							{service.ok ? `${service.ms} ms` : (service.status ?? '—')}
						</span>
						<span class="pill" data-tone={service.ok ? 'ok' : 'bad'}>
							{service.ok ? m.adminHealthUp() : m.adminHealthDown()}
						</span>
					</li>
				{:else}
					<li class="px-4 py-3 text-sm text-[var(--muted)]">{m.adminHealthNoData()}</li>
				{/each}
			</ul>
		</section>

		<section class="mt-8" aria-labelledby="server-heading">
			<h2 id="server-heading" class="section-title flex items-center gap-2">
				<IconServer class="size-4" aria-hidden="true" />
				{m.adminHealthServer()}
			</h2>
			<div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
				{#each meters as meter (meter.label)}
					<div class="panel p-4">
						<span class="text-xs text-[var(--muted)]">{meter.label}</span>
						<strong class="mt-1 block font-mono text-2xl font-bold text-[var(--strong)]">
							{meter.percent == null ? '—' : `${Math.round(meter.percent)}%`}
						</strong>
						<div class="meter mt-2" data-tone={meterTone(meter.percent)}>
							<span style:width="{Math.min(100, meter.percent ?? 0)}%"></span>
						</div>
						{#if meter.detail}
							<p class="mt-1.5 text-xs text-[var(--muted)]">{meter.detail}</p>
						{/if}
					</div>
				{/each}
				<div class="panel p-4">
					<span class="text-xs text-[var(--muted)]">{m.adminHealthUptime()}</span>
					<strong class="mt-1 block font-mono text-2xl font-bold text-[var(--strong)]">
						{host?.uptimeSeconds == null ? '—' : formatUptime(host.uptimeSeconds)}
					</strong>
				</div>
			</div>
		</section>

		<section class="mt-8" aria-labelledby="db-heading">
			<h2 id="db-heading" class="section-title flex items-center gap-2">
				<IconDatabase class="size-4" aria-hidden="true" />
				{m.adminHealthDb()}
			</h2>
			{#if data.health}
				<div class="panel mt-3 p-5">
					<dl class="grid gap-4 sm:grid-cols-3">
						<div>
							<dt class="text-xs text-[var(--muted)]">{m.adminHealthSize()}</dt>
							<dd class="font-mono text-2xl font-bold text-[var(--strong)]">
								{data.health.dbPretty}
							</dd>
						</div>
						<div>
							<dt class="text-xs text-[var(--muted)]">{m.adminHealthConnections()}</dt>
							<dd class="font-mono text-2xl font-bold text-[var(--strong)]">
								{data.health.connections}
							</dd>
						</div>
						<div>
							<dt class="text-xs text-[var(--muted)]">PostgreSQL</dt>
							<dd class="truncate pt-2 text-sm text-[var(--strong)]">
								{data.health.postgresVersion.split(' on ')[0].split(',')[0]}
							</dd>
						</div>
					</dl>
					<h3 class="mt-6 text-xs font-bold tracking-widest text-[var(--muted)] uppercase">
						{m.adminHealthTables()}
					</h3>
					<ul class="mt-2 space-y-2 text-sm">
						{#each data.health.tables as [name, bytes] (name)}
							<li>
								<div class="flex justify-between gap-3">
									<span class="truncate font-mono text-xs">{name}</span>
									<span class="shrink-0 font-mono text-xs text-[var(--muted)]">
										{formatBytes(bytes)}
									</span>
								</div>
								<div class="meter mt-1 h-1!">
									<span style:width="{(bytes / largestTable) * 100}%"></span>
								</div>
							</li>
						{/each}
					</ul>
				</div>
			{:else}
				<p class="panel mt-3 p-5 text-sm text-[var(--muted)]">{m.adminHealthNoData()}</p>
			{/if}
		</section>

		<p class="mt-6 text-xs text-[var(--muted)]">{m.adminHealthAutoRefresh()}</p>
		<SiteFooter />
	</main>
{/key}

<style>
	.section-title {
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.panel {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
	}
	[data-tone='ok'] {
		--tone: #16a34a;
	}
	[data-tone='warn'] {
		--tone: #d97706;
	}
	[data-tone='bad'] {
		--tone: #dc2626;
	}
	.banner {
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
	.dot {
		width: 0.625rem;
		height: 0.625rem;
		border-radius: 999px;
		flex-shrink: 0;
		background: var(--tone, var(--muted));
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--tone, var(--muted)) 25%, transparent);
	}
	.pill {
		font-size: 0.7rem;
		font-weight: 700;
		padding: 0.125rem 0.5rem;
		border-radius: 999px;
		color: var(--tone);
		background: color-mix(in srgb, var(--tone) 12%, transparent);
	}
	.meter {
		height: 0.375rem;
		overflow: hidden;
		border-radius: 999px;
		background: var(--bg-2);
	}
	.meter > span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--tone, var(--accent));
		transition: width 250ms ease;
	}
	@media (prefers-reduced-motion: reduce) {
		.meter > span {
			transition: none;
		}
	}
</style>
