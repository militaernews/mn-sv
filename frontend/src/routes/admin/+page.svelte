<script lang="ts">
	import IconActivity from '~icons/lucide/activity';
	import IconBug from '~icons/lucide/bug';
	import IconChartColumn from '~icons/lucide/chart-column';
	import IconGift from '~icons/lucide/gift';
	import IconGithub from '~icons/lucide/github';
	import IconRadar from '~icons/lucide/radar';
	import IconSearch from '~icons/lucide/search';
	import IconUserPlus from '~icons/lucide/user-plus';
	import IconUsers from '~icons/lucide/users';
	import SeoHead from '#lib/SeoHead.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import Attention from '#lib/admin/Attention.svelte';
	import BarChart from '#lib/admin/BarChart.svelte';
	import LoadMeter from '#lib/admin/LoadMeter.svelte';
	import MeterList from '#lib/admin/MeterList.svelte';
	import PageHead from '#lib/admin/PageHead.svelte';
	import SectionProblem from '#lib/admin/SectionProblem.svelte';
	import Stat from '#lib/admin/Stat.svelte';
	import { SLOTS_BAD, SLOTS_WARN } from '#lib/admin/collectors.js';
	import { eventName, serviceName } from '#lib/admin/labels.js';
	import { change } from '#lib/admin/usage.js';
	import { ago } from '#lib/convert/time.js';
	import { formatDateTime } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { compact, full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const locale = $derived(localeState.value);

	// GitHub answers later than the rest; the last answer stays while the next one is read.
	let github = $state.raw<Awaited<PageData['github']>>();
	$effect(() => {
		const answer = data.github;
		answer.then((value) => {
			if (answer === data.github) github = value;
		});
	});
	const project = $derived(github?.ok ? github.data : null);
</script>

<SeoHead title={m.adminOverviewTitle()} description={m.adminText()} path="/admin" />

<PageHead title={m.adminOverviewTitle()} at={data.checkedAt} />

<div class="mb-4 flex flex-wrap items-stretch gap-2">
	<form
		class="flex min-w-[min(100%,17rem)] flex-[1_1_17rem] items-center gap-2 rounded-full border border-line bg-card pl-4 transition-colors duration-150 ease-[ease] focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--ring)]"
		action="/admin/users"
		method="get"
		role="search"
	>
		<IconSearch class="size-[18px] shrink-0 text-muted" aria-hidden="true" />
		<input
			class="min-w-0 min-h-11 flex-1 bg-transparent text-base text-ink outline-none [&::-webkit-search-cancel-button]:hidden"
			name="q"
			type="search"
			required
			maxlength="100"
			autocomplete="off"
			enterkeyhint="search"
			aria-label={m.adminFindUser()}
			placeholder={m.adminFindUser()}
		/>
		<button
			type="submit"
			class="self-stretch rounded-full px-4 text-[0.85rem] font-bold text-accent hover:underline hover:underline-offset-[3px]"
			>{m.adminUsersSearch()}</button
		>
	</form>
	<a
		class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
		href="/admin/gifts#create"
	>
		<IconGift class="size-4" aria-hidden="true" />
		{m.adminGiftsCreate()}
	</a>
	<a
		class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
		href="/admin/access#invites"
	>
		<IconUserPlus class="size-4" aria-hidden="true" />
		{m.adminInviteEditor()}
	</a>
</div>

<Attention findings={data.findings} now={data.checkedAt} />

<div class="mt-4 grid gap-4 md:grid-cols-2">
	<AdminCard
		title={m.adminTelemetryTitle()}
		icon={IconChartColumn}
		description={data.usage.ok && data.usage.data.before
			? m.adminUsageCompared({ days: data.days })
			: m.adminUsageLast({ days: data.days })}
		href="/admin/usage?days={data.days}"
		section={data.usage}
		class="md:col-span-2"
	>
		{#snippet children(usage)}
			{const kinds = $derived(new Map(usage.byKind))}
			{const count = $derived((kind: string) => kinds.get(kind) ?? 0)}
			{const before = $derived(usage.before)}
			{const more = $derived((kind: string) =>
				change(count(kind), before ? (before.byKind[kind] ?? 0) : null)
			)}
			<div class="grid grid-cols-2 gap-2 lg:grid-cols-4">
				<Stat
					label={m.adminTelemetryEvents()}
					value={usage.total}
					change={change(usage.total, before?.events)}
				/>
				<Stat label={m.adminTelemetryUsers()} value={usage.uniqueUsers} href="/admin/users" />
				<Stat
					label={m.adminTelemetryAppOpen()}
					value={count('app_open')}
					change={more('app_open')}
				/>
				<Stat label={m.adminOverviewLogins()} value={count('login')} change={more('login')} />
			</div>
			<div class="mt-6 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
				<div>
					<h3 class="mb-3 text-sm font-bold text-strong">{m.adminTelemetryDays()}</h3>
					<BarChart
						series={usage.series}
						label={m.adminTelemetryDays()}
						unit={m.adminTelemetryEvents()}
						note={(index) =>
							`${m.adminTelemetryUsers()}: ${full(usage.series[index].users, locale)}`}
					/>
				</div>
				<div>
					<h3 class="mb-3 text-sm font-bold text-strong">{m.adminWhatHappened()}</h3>
					{#if usage.byKind.length}
						<MeterList
							items={usage.byKind
								.slice(0, 5)
								.map(([kind, value]) => ({ key: kind, label: eventName(kind), value }))}
						/>
					{:else}
						<p class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">{m.adminUsageNone()}</p>
					{/if}
				</div>
			</div>
		{/snippet}
	</AdminCard>

	<AdminCard
		title={m.adminHealthTitle()}
		icon={IconActivity}
		href="/admin/health"
		section={data.services}
	>
		{#snippet children(services)}
			<ul class="flex flex-wrap gap-1.5">
				{#each services as service (service.name)}
					<li
						class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
						data-tone={service.ok ? 'ok' : 'bad'}
					>
						<span
							class="size-2.5 shrink-0 rounded-full bg-[var(--tone,var(--muted))] shadow-[0_0_0_3px_color-mix(in_srgb,var(--tone,var(--muted))_25%,transparent)]"
							aria-hidden="true"
						></span>
						{serviceName(service.name)}
						· {service.ok ? `${full(service.ms, locale)} ms` : m.adminHealthDown()}
					</li>
				{:else}
					<li class="w-full rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">
						{m.adminHealthNoData()}
					</li>
				{/each}
			</ul>
			{#if data.health.ok}
				{const h = $derived(data.health.data)}
				<div class="mt-4 grid gap-3">
					<LoadMeter label={m.adminHealthCpu()} percent={h.cpuPercent} />
					<LoadMeter label={m.adminHealthMemory()} percent={h.memoryPercent} />
					<LoadMeter label={m.adminHealthDisk()} percent={h.diskPercent} />
				</div>
				<p class="mt-4 text-xs text-muted">
					{m.adminHealthDb()}: {h.dbPretty} · {m.adminHealthConnections()}: {full(
						h.connections,
						locale
					)}
				</p>
			{:else}
				<div class="mt-4">
					<SectionProblem name={m.adminHealthServer()} error={data.health.error} />
				</div>
			{/if}
		{/snippet}
	</AdminCard>

	<AdminCard
		title={m.adminNavCollectors()}
		icon={IconRadar}
		href="/admin/collectors"
		section={data.collectors}
	>
		{#snippet children(collectors)}
			{#if collectors.accounts}
				{const { used, limit } = $derived(collectors.slots)}
				<div class="grid grid-cols-2 gap-2">
					<Stat
						label={m.adminCollectorsHealthy()}
						value={m.adminCollectorsSlotsValue({
							used: collectors.healthy,
							limit: collectors.accounts
						})}
					/>
					<Stat
						label={m.adminCollectorsPosts()}
						value={compact(collectors.posts, locale)}
						hint={m.adminPerDay({ count: compact(Math.round(collectors.posts / 30), locale) })}
					/>
				</div>
				{#if limit}
					<div class="mt-4">
						<LoadMeter
							label={m.adminCollectorsSlots()}
							percent={(used / limit) * 100}
							detail={m.adminSlotsFree({ count: full(limit - used, locale) })}
							warn={SLOTS_WARN}
							bad={SLOTS_BAD}
						/>
					</div>
				{/if}
			{:else}
				<p class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">
					{m.adminCollectorsNoAccounts()}
				</p>
			{/if}
		{/snippet}
	</AdminCard>

	<AdminCard title={m.adminNavAccess()} icon={IconUsers} href="/admin/access">
		{#snippet children()}
			<div class="grid grid-cols-3 gap-2">
				{#if data.roles.ok}
					<Stat label={m.adminOverviewAdmins()} value={data.roles.data.admins} />
					<Stat label={m.adminOverviewEditors()} value={data.roles.data.editors} />
				{:else}
					<div class="col-span-3">
						<SectionProblem name={m.adminRolesTitle()} error={data.roles.error} />
					</div>
				{/if}
				{#if data.invites.ok}
					<Stat
						label={m.adminOverviewOpenInvites()}
						value={data.invites.data.open}
						href="/admin/access#invites"
					/>
				{:else}
					<div class="col-span-3">
						<SectionProblem name={m.adminInvitesTitle()} error={data.invites.error} />
					</div>
				{/if}
			</div>
		{/snippet}
	</AdminCard>

	<AdminCard title={m.adminNavGifts()} icon={IconGift} href="/admin/gifts" section={data.gifts}>
		{#snippet children(gifts)}
			<div class="grid grid-cols-2 gap-2">
				<Stat
					label={m.adminGiftsStatusActive()}
					value={m.adminCollectorsSlotsValue({ used: gifts.active, limit: gifts.codes })}
				/>
				<Stat label={m.adminGiftsUses()} value={gifts.claims} />
			</div>
			{#if data.usage.ok}
				{const { byKind, before } = $derived(data.usage.data)}
				{const claimed = $derived(byKind.find(([kind]) => kind === 'gift_redeem')?.[1] ?? 0)}
				<div class="mt-2">
					<Stat
						label={m.adminClaimedLately({ days: data.days })}
						value={claimed}
						change={change(claimed, before?.byKind.gift_redeem)}
					/>
				</div>
			{/if}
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
				<ul class="divide-y divide-line">
					{#each data.errors as entry, index (index)}
						<li class="min-w-0 py-2 first:pt-0 last:pb-0">
							<div class="flex flex-wrap items-center gap-2 text-sm">
								<span
									class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
									data-tone="bad">{entry.status ?? entry.errorType}</span
								>
								<span class="font-semibold text-strong">{entry.context}</span>
								<time
									class="ml-auto text-xs text-muted"
									datetime={new Date(entry.at).toISOString()}
									title={formatDateTime(entry.at)}
								>
									{ago(entry.at, data.checkedAt, locale)}
								</time>
							</div>
							<p class="mt-0.5 truncate font-mono text-xs text-muted" title={entry.message}>
								{entry.message}
							</p>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">{m.adminErrorsEmpty()}</p>
			{/if}
		{/snippet}
	</AdminCard>

	<AdminCard title={m.adminStatsTitle()} icon={IconGithub}>
		{#snippet children()}
			<div class="grid grid-cols-3 gap-2">
				<Stat label={m.adminStars()} value={project?.stars ?? null} />
				<Stat label={m.adminForks()} value={project?.forks ?? null} />
				<Stat label={m.adminIssues()} value={project?.issues ?? null} />
				<Stat label={m.adminChannels()} value={data.catalog.channels} />
				<Stat label={m.adminProjects()} value={data.catalog.projects} />
				<Stat label={m.adminDocs()} value={data.catalog.docs} href="/docs" />
			</div>
			{#if github && !github.ok}
				<p class="mt-3 text-xs text-muted">{m.adminGithubSilent()} {github.error}</p>
			{/if}
		{/snippet}
	</AdminCard>
</div>
