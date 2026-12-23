<script lang="ts">
	import IconActivity from '~icons/lucide/activity';
	import IconBell from '~icons/lucide/bell';
	import IconBellRing from '~icons/lucide/bell-ring';
	import IconBug from '~icons/lucide/bug';
	import IconCopy from '~icons/lucide/copy';
	import IconDatabase from '~icons/lucide/database';
	import IconServer from '~icons/lucide/server';
	import { untrack } from 'svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import ErrorList from '#lib/admin/ErrorList.svelte';
	import LoadMeter from '#lib/admin/LoadMeter.svelte';
	import MeterList from '#lib/admin/MeterList.svelte';
	import PageHead from '#lib/admin/PageHead.svelte';
	import Stat from '#lib/admin/Stat.svelte';
	import VisitColumns from '#lib/admin/VisitColumns.svelte';
	import { groupErrors } from '#lib/admin/errors.js';
	import { serviceAffects, serviceName } from '#lib/admin/labels.js';
	import { median, remember, stateChanges, type Change, type Sample } from '#lib/admin/visit.js';
	import { formatDateTime } from '#lib/date.js';
	import { formatBytes, formatUptime } from '#lib/format.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import { copyText, toasts } from '#lib/toast.svelte.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const EVERY = 30;
	const locale = $derived(localeState.value);

	const services = $derived(data.services.ok ? data.services.data : []);
	const down = $derived(services.filter((service) => !service.ok).length);
	const overall = $derived(
		!services.length
			? { tone: 'warn', text: m.adminHealthNoData() }
			: down === 0
				? { tone: 'ok', text: m.adminHealthAllUp() }
				: { tone: 'bad', text: m.adminHealthSomeDown({ down, total: services.length }) }
	);
	// Explain an outage of the whole backend; the parts below give the exact reason.
	const outage = $derived(
		data.health.ok || data.services.ok
			? null
			: !data.config.configured
				? m.adminHealthNoApiUrl()
				: !data.config.tokenConfigured
					? m.adminHealthNoToken()
					: m.adminHealthOutage()
	);
	const host = $derived(data.health.ok ? data.health.data.host : null);
	const version = (text: string) =>
		text.split(' on ')[0].split(',')[0].replace('PostgreSQL ', '').split(' (')[0];

	/** Every check of this visit; nothing of it is stored. */
	let history = $state.raw<Record<string, Sample[]>>({});
	let changes = $state.raw<Change[]>([]);
	let known: { name: string; ok: boolean }[] = [];
	$effect(() => {
		const at = data.checkedAt;
		// Without an answer the last known state stays: it is not news about a single service.
		if (!data.services.ok) return;
		const list = data.services.data;
		untrack(() => {
			history = remember(
				history,
				at,
				Object.fromEntries(list.map(({ name, ok, ms }) => [name, ok ? ms : null]))
			);
			const news = stateChanges(known, list, at);
			known = list;
			if (!news.length) return;
			changes = [...news, ...changes].slice(0, 20);
			for (const { name, ok } of news)
				toasts.show(
					ok
						? m.adminServiceBack({ name: serviceName(name) })
						: m.adminFindService({ name: serviceName(name) }),
					{ tone: ok ? 'ok' : 'error', duration: 8000 }
				);
		});
	});

	/** Goes on checking while the tab is in the background; its title says what is down. */
	let watching = $state(false);

	/** The state in plain text, for a message to somebody else. */
	function report(): string {
		const percent = (value: number | null | undefined) =>
			value == null ? '—' : `${Math.round(value)} %`;
		const lines = [
			`${m.adminHealthTitle()}, ${formatDateTime(data.checkedAt)}`,
			overall.text,
			...services.map(
				({ name, ok, ms, status }) =>
					`- ${serviceName(name)}: ${ok ? `${m.adminHealthUp()}, ${ms} ms` : `${m.adminHealthDown()}${status ? ` (HTTP ${status})` : ''}`}`
			)
		];
		if (data.health.ok) {
			const { dbPretty, connections } = data.health.data;
			lines.push(
				`${m.adminHealthCpu()}: ${percent(host?.cpuPercent)}`,
				`${m.adminHealthMemory()}: ${percent(host?.memory?.percent)}`,
				`${m.adminHealthDisk()}: ${percent(host?.disk?.percent)}`,
				`${m.adminHealthDb()}: ${dbPretty}, ${m.adminHealthConnections()}: ${connections}`
			);
		}
		const groups = groupErrors(data.errors);
		if (groups.length)
			lines.push(
				`${m.adminErrorsTitle()}:`,
				...groups
					.slice(0, 10)
					.map(
						({ latest, count }) =>
							`- ${latest.status ?? latest.errorType} ${latest.context} × ${count}, ${formatDateTime(latest.at)}: ${latest.message}`
					)
			);
		return lines.join('\n');
	}
</script>

<SeoHead
	title={down ? m.adminHealthTabDown({ count: down }) : m.adminHealthTitle()}
	description={m.adminHealthText()}
	path="/admin/health"
/>

<PageHead
	title={m.adminHealthTitle()}
	text={m.adminHealthText()}
	at={data.checkedAt}
	every={EVERY}
	unseen={watching}
>
	<button
		type="button"
		class="admin-button-quiet"
		onclick={() => copyText(report(), m.adminCopied(), m.toastCopyFailed())}
	>
		<IconCopy class="size-4" aria-hidden="true" />
		{m.adminHealthCopy()}
	</button>
</PageHead>

<div class="state" data-tone={overall.tone}>
	<span class="admin-dot" aria-hidden="true"></span>
	<div class="min-w-0 grow basis-56">
		<strong role="status">{overall.text}</strong>
		<p>
			{outage ?? (watching ? m.adminHealthWatching() : m.adminHealthEvery({ seconds: EVERY }))}
		</p>
	</div>
	<button
		type="button"
		class="admin-button-quiet"
		aria-pressed={watching}
		onclick={() => (watching = !watching)}
	>
		{#if watching}
			<IconBellRing class="size-4" aria-hidden="true" />
		{:else}
			<IconBell class="size-4" aria-hidden="true" />
		{/if}
		{m.adminHealthWatch()}
	</button>
</div>

<div class="mt-4 grid items-start gap-4 lg:grid-cols-2">
	<AdminCard
		title={m.adminHealthServices()}
		icon={IconActivity}
		description={m.adminHealthServicesText()}
		section={data.services}
		id="services"
		class="lg:col-span-2"
	>
		{#snippet children(services)}
			{#if services.length}
				<ul class="services">
					{#each services as service (service.name)}
						{const samples = $derived(history[service.name] ?? [])}
						{const usual = $derived(median(samples))}
						{const affects = $derived(serviceAffects(service.name))}
						<li data-tone={service.ok ? 'ok' : 'bad'}>
							<span class="admin-dot mt-1.5" aria-hidden="true"></span>
							<div class="min-w-0">
								<strong>{serviceName(service.name)}</strong>
								{#if affects}<p>{affects}</p>{/if}
								{#if !service.ok}
									<p class="help">
										{service.status
											? m.adminServiceAnswers({ status: service.status })
											: m.adminServiceSilent()}
									</p>
								{/if}
							</div>
							<div class="visit">
								<VisitColumns {samples} />
								{#if usual !== null}
									<span>{m.adminServiceUsual({ ms: full(Math.round(usual), locale) })}</span>
								{/if}
							</div>
							<div class="now">
								<span class="admin-pill">
									{service.ok ? m.adminHealthUp() : m.adminHealthDown()}
								</span>
								<span
									>{service.ok ? `${full(service.ms, locale)} ms` : (service.status ?? '—')}</span
								>
							</div>
						</li>
					{/each}
				</ul>
				{#if changes.length}
					<h3 class="mt-5 text-sm font-bold text-[var(--strong)]">{m.adminHealthSeen()}</h3>
					<ul class="mt-2 grid gap-1 text-sm">
						{#each changes as { at, name, ok }, index (index)}
							<li class="flex flex-wrap items-center gap-2" data-tone={ok ? 'ok' : 'bad'}>
								<span class="admin-dot" aria-hidden="true"></span>
								<time class="text-[var(--muted)]" datetime={new Date(at).toISOString()}>
									{formatDateTime(at).split(', ')[1]}
								</time>
								{ok
									? m.adminServiceBack({ name: serviceName(name) })
									: m.adminFindService({ name: serviceName(name) })}
							</li>
						{/each}
					</ul>
				{/if}
			{:else}
				<p class="admin-empty">{m.adminHealthNoData()}</p>
			{/if}
		{/snippet}
	</AdminCard>

	<!-- Server and database come from one request, so one card says why both are missing. -->
	<AdminCard
		title={data.health.ok
			? m.adminHealthServer()
			: `${m.adminHealthServer()} · ${m.adminHealthDb()}`}
		icon={IconServer}
		section={data.health}
		id="server"
		class={[!data.health.ok && 'lg:col-span-2']}
	>
		{#snippet children()}
			<div class="grid gap-5">
				<LoadMeter
					label={m.adminHealthCpu()}
					percent={host?.cpuPercent ?? null}
					detail={m.adminFindLoadText()}
				/>
				<LoadMeter
					label={m.adminHealthMemory()}
					percent={host?.memory?.percent ?? null}
					detail={host?.memory
						? `${formatBytes(host.memory.availableBytes)} ${m.adminHealthAvailable()}`
						: undefined}
				/>
				<LoadMeter
					label={m.adminHealthDisk()}
					percent={host?.disk?.percent ?? null}
					detail={host?.disk
						? `${formatBytes(host.disk.freeBytes)} ${m.adminHealthAvailable()}`
						: undefined}
				/>
				<Stat
					label={m.adminHealthUptime()}
					value={host?.uptimeSeconds == null ? null : formatUptime(host.uptimeSeconds)}
				/>
			</div>
		{/snippet}
	</AdminCard>

	{#if data.health.ok}
		{const health = $derived(data.health.data)}
		<AdminCard title={m.adminHealthDb()} icon={IconDatabase} id="database">
			{#snippet children()}
				<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
					<Stat label={m.adminHealthSize()} value={health.dbPretty} />
					<Stat label={m.adminHealthConnections()} value={health.connections} />
					<Stat label="PostgreSQL" value={version(health.postgresVersion)} />
				</div>
				<h3 class="mt-5 mb-3 text-sm font-bold text-[var(--strong)]">{m.adminHealthTables()}</h3>
				{#if health.tables.length}
					<MeterList
						mono
						show={6}
						items={health.tables.map(([name, bytes]) => ({
							key: name,
							label: name,
							value: bytes,
							text: formatBytes(bytes),
							note: health.dbBytes ? `${Math.round((bytes / health.dbBytes) * 100)} %` : undefined
						}))}
					/>
				{:else}
					<p class="admin-empty">{m.adminEmpty()}</p>
				{/if}
			{/snippet}
		</AdminCard>
	{/if}

	<AdminCard
		title={m.adminErrorsTitle()}
		icon={IconBug}
		description={m.adminErrorsText()}
		id="errors"
		class="lg:col-span-2"
	>
		{#snippet children()}
			<ErrorList errors={data.errors} now={data.checkedAt} />
		{/snippet}
	</AdminCard>
</div>

<style>
	.state {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		border: 1px solid color-mix(in oklab, var(--tone) 45%, var(--line));
		border-radius: 1.125rem;
		background: color-mix(in oklab, var(--tone) 9%, var(--card));
		padding: 0.875rem 1.25rem;
	}
	.state strong {
		font-size: 1.05rem;
		color: var(--strong);
	}
	.state p {
		font-size: 0.85rem;
		text-wrap: pretty;
		color: var(--muted);
	}
	.state [aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--strong);
	}
	.services > li {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto 5.5rem;
		align-items: start;
		gap: 0.25rem 0.875rem;
		padding-block: 0.75rem;
	}
	.services > li + li {
		border-top: 1px solid var(--line);
	}
	.services strong {
		color: var(--strong);
	}
	.services p {
		font-size: 0.825rem;
		text-wrap: pretty;
		color: var(--muted);
	}
	.services .help {
		margin-top: 0.25rem;
		font-weight: 600;
		color: var(--tone-ink);
	}
	.visit,
	.now {
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.visit span {
		display: block;
		margin-top: 0.25rem;
	}
	.now {
		display: grid;
		justify-items: end;
		gap: 0.25rem;
	}
	@media (max-width: 34rem) {
		.services > li {
			grid-template-columns: auto minmax(0, 1fr) auto;
		}
		.visit {
			grid-area: 2 / 2;
		}
		.now {
			grid-area: 1 / 3;
		}
	}
</style>
