<script lang="ts">
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconDatabase from '~icons/lucide/database';
	import IconHardDrive from '~icons/lucide/hard-drive';
	import IconRefreshCw from '~icons/lucide/refresh-cw';
	import { invalidateAll } from '$app/navigation';
	import SeoHead from '#lib/SeoHead.svelte';
	import { formatDateTime } from '#lib/date.js';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	const outage = $derived(
		!data.db && !data.dataApi.configured
			? 'MN_DATA_API_URL is not configured on this deployment.'
			: !data.db && !data.dataApi.tokenConfigured
				? 'TELEGRAM_BOT_TOKEN is missing, so the data API cannot authenticate.'
				: !data.db
					? 'The data API did not respond. Check the service and its token.'
					: null
	);
	let refreshing = $state(false);
	async function refresh() {
		refreshing = true;
		await invalidateAll();
		refreshing = false;
	}
</script>

{#key localeState.value}
	<SeoHead title={s('adminHealthTitle')} description={s('adminHealthText')} path="/admin/health" />

	<main class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
		<a
			href="/admin"
			class="inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--accent)]"
		>
			<IconArrowLeft class="size-4" aria-hidden="true" />
			{s('adminTitle')}
		</a>
		<h1
			class="mt-5 flex items-center gap-3 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl"
		>
			<IconDatabase class="size-8 text-[var(--accent)]" aria-hidden="true" />
			{s('adminHealthTitle')}
		</h1>
		<p class="mt-2 text-[var(--muted)]">{s('adminHealthText')}</p>

		<div class="mt-4 flex flex-wrap items-center gap-3">
			{#if outage}
				<span
					class="rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-500"
				>
					{outage}
				</span>
			{/if}
			<button
				type="button"
				class="btn rounded-full btn-outline btn-sm"
				onclick={refresh}
				disabled={refreshing}
			>
				<IconRefreshCw class="size-4 {refreshing ? 'animate-spin' : ''}" aria-hidden="true" />
				{refreshing ? 'Refreshing…' : 'Refresh'}
			</button>
		</div>

		<p class="mt-2 text-xs text-[var(--muted)]">
			{s('adminHealthChecked')}: {data.db ? formatDateTime(data.db.at * 1000) : '—'}
		</p>
		<div class="mt-6 grid gap-3 sm:grid-cols-2">
			<div class="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-4">
				<span class="text-xs text-[var(--muted)]">{s('adminHealthCpu')}</span>
				<strong class="mt-1 block text-2xl font-extrabold text-[var(--accent)]">
					{data.db?.host.cpuPercent == null ? '—' : `${data.db?.host.cpuPercent}%`}
				</strong>
				<div class="mt-2 h-2 overflow-hidden rounded-full bg-[var(--card)]">
					<div
						class="h-full bg-[var(--accent)]"
						style="width:{data.db?.host.cpuPercent ?? 0}%"
					></div>
				</div>
			</div>
			<div class="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-4">
				<span class="text-xs text-[var(--muted)]">{s('adminHealthMemory')}</span>
				<strong class="mt-1 block text-2xl font-extrabold text-[var(--accent)]">
					{data.db?.host.memory ? `${data.db?.host.memory.percent}%` : '—'}
				</strong>
				<p class="mt-1 text-xs text-[var(--muted)]">
					{data.db?.host.memory?.pretty ?? '—'}
					{data.db?.host.memory ? s('adminHealthAvailable') : ''}
				</p>
			</div>
			<div class="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-4">
				<span class="text-xs text-[var(--muted)]">{s('adminHealthDisk')}</span>
				<strong class="mt-1 block text-2xl font-extrabold text-[var(--accent)]">
					{data.db?.host.disk ? `${data.db?.host.disk.percent}%` : '—'}
				</strong>
				<p class="mt-1 text-xs text-[var(--muted)]">
					{data.db?.host.disk?.pretty ?? '—'}
					{data.db?.host.disk ? s('adminHealthAvailable') : ''}
				</p>
			</div>
			<div class="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-4">
				<span class="text-xs text-[var(--muted)]">{s('adminHealthUptime')}</span>
				<strong class="mt-1 block text-2xl font-extrabold text-[var(--accent)]">
					{data.db?.host.uptimeSeconds == null
						? '—'
						: `${Math.floor(data.db?.host.uptimeSeconds / 86400)}d ${Math.floor((data.db?.host.uptimeSeconds % 86400) / 3600)}h`}
				</strong>
			</div>
		</div>

		<div class="mt-8 grid gap-4 sm:grid-cols-2">
			<section class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
				<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
					<IconDatabase class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{s('adminHealthDb')}
				</h2>
				{#if data.db}
					<p class="mt-4 text-3xl font-extrabold text-[var(--accent)]">{data.db.pretty}</p>
					<p class="mt-1 text-xs text-[var(--muted)]">{data.db.version}</p>
					<p class="mt-2 text-xs text-[var(--muted)]">
						{s('adminHealthConnections')}: {data.db.connections}
					</p>
					<h3 class="mt-5 text-xs font-bold tracking-widest text-[var(--muted)] uppercase">
						{s('adminHealthTables')}
					</h3>
					<ul class="mt-2 space-y-1 text-xs">
						{#each data.db.tables as table (table.name)}
							<li class="flex justify-between gap-3">
								<span class="truncate font-mono">{table.name}</span>
								<span class="shrink-0 text-[var(--muted)]">{table.pretty}</span>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="mt-4 text-sm text-[var(--muted)]">{s('adminHealthUnavailable')}</p>
				{/if}
			</section>

			<section class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
				<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
					<IconHardDrive class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{s('adminHealthStorage')}
				</h2>
				{#if data.storage}
					<p class="mt-4 text-3xl font-extrabold text-[var(--accent)]">
						{data.storage.pretty}
					</p>
					<p class="mt-1 text-xs text-[var(--muted)]">{data.storage.bucket}</p>
					<p class="mt-2 text-xs text-[var(--muted)]">
						{s('adminHealthObjects')}: {data.storage.objects}
					</p>
				{:else}
					<p class="mt-4 text-sm text-[var(--muted)]">{s('adminHealthUnavailable')}</p>
				{/if}
			</section>
		</div>

		<SiteFooter />
	</main>
{/key}
