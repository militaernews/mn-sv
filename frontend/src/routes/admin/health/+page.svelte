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
		class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
		onclick={() => copyText(report(), m.adminCopied(), m.toastCopyFailed())}
	>
		<IconCopy class="size-4" aria-hidden="true" />
		{m.adminHealthCopy()}
	</button>
</PageHead>

<div
	class="flex flex-wrap items-center gap-3 rounded-card border border-[color-mix(in_oklab,var(--tone)_45%,var(--line))] bg-[color-mix(in_oklab,var(--tone)_9%,var(--card))] px-5 py-3.5"
	data-tone={overall.tone}
>
	<span
		class="size-2.5 shrink-0 rounded-full bg-[var(--tone,var(--muted))] shadow-[0_0_0_3px_color-mix(in_srgb,var(--tone,var(--muted))_25%,transparent)]"
		aria-hidden="true"
	></span>
	<div class="min-w-0 grow basis-56">
		<strong class="text-[1.05rem] text-strong" role="status">{overall.text}</strong>
		<p class="text-[0.85rem] text-pretty text-muted">
			{outage ?? (watching ? m.adminHealthWatching() : m.adminHealthEvery({ seconds: EVERY }))}
		</p>
	</div>
	<button
		type="button"
		class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-strong aria-pressed:hover:border-accent aria-pressed:hover:bg-accent-soft aria-pressed:hover:text-strong"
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
				<ul class="[&>li+li]:border-t [&>li+li]:border-line">
					{#each services as service (service.name)}
						{const samples = $derived(history[service.name] ?? [])}
						{const usual = $derived(median(samples))}
						{const affects = $derived(serviceAffects(service.name))}
						<li
							class="grid grid-cols-[auto_minmax(0,1fr)_auto_5.5rem] items-start gap-x-3.5 gap-y-1 py-3 max-[34rem]:grid-cols-[auto_minmax(0,1fr)_auto]"
							data-tone={service.ok ? 'ok' : 'bad'}
						>
							<span
								class="mt-1.5 size-2.5 shrink-0 rounded-full bg-[var(--tone,var(--muted))] shadow-[0_0_0_3px_color-mix(in_srgb,var(--tone,var(--muted))_25%,transparent)]"
								aria-hidden="true"
							></span>
							<div class="min-w-0">
								<strong class="text-strong">{serviceName(service.name)}</strong>
								{#if affects}<p class="text-[0.825rem] text-pretty text-muted">{affects}</p>{/if}
								{#if !service.ok}
									<p class="mt-1 text-[0.825rem] font-semibold text-pretty text-[var(--tone-ink)]">
										{service.status
											? m.adminServiceAnswers({ status: service.status })
											: m.adminServiceSilent()}
									</p>
								{/if}
							</div>
							<div
								class="text-xs tabular-nums text-muted max-[34rem]:col-start-2 max-[34rem]:row-start-2"
							>
								<VisitColumns {samples} />
								{#if usual !== null}
									<span class="mt-1 block"
										>{m.adminServiceUsual({ ms: full(Math.round(usual), locale) })}</span
									>
								{/if}
							</div>
							<div
								class="grid justify-items-end gap-1 text-xs tabular-nums text-muted max-[34rem]:col-start-3 max-[34rem]:row-start-1"
							>
								<span
									class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
								>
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
					<h3 class="mt-5 text-sm font-bold text-strong">{m.adminHealthSeen()}</h3>
					<ul class="mt-2 grid gap-1 text-sm">
						{#each changes as { at, name, ok }, index (index)}
							<li class="flex flex-wrap items-center gap-2" data-tone={ok ? 'ok' : 'bad'}>
								<span
									class="size-2.5 shrink-0 rounded-full bg-[var(--tone,var(--muted))] shadow-[0_0_0_3px_color-mix(in_srgb,var(--tone,var(--muted))_25%,transparent)]"
									aria-hidden="true"
								></span>
								<time class="text-muted" datetime={new Date(at).toISOString()}>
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
				<p class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">{m.adminHealthNoData()}</p>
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
				<h3 class="mt-5 mb-3 text-sm font-bold text-strong">{m.adminHealthTables()}</h3>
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
					<p class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">{m.adminEmpty()}</p>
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
