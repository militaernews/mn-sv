<script lang="ts">
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import IconRadar from '~icons/lucide/radar';
	import IconHistory from '~icons/lucide/history';
	import IconListTree from '~icons/lucide/list-tree';
	import IconSearch from '~icons/lucide/search';
	import IconArrowRightLeft from '~icons/lucide/arrow-right-left';
	import IconTriangleAlert from '~icons/lucide/triangle-alert';
	import SeoHead from '#lib/SeoHead.svelte';
	import ActionNotice from '#lib/admin/ActionNotice.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import type { AdminActionResult } from '#lib/admin/section.js';
	import {
		fillDays,
		formatSeconds,
		missingSample,
		runSeconds,
		slotPercent,
		slotTone,
		sourcesHref,
		sparkline
	} from '#lib/admin/collectors.js';
	import { formatDateTime } from '#lib/date.js';
	import { TREND_COLOUR, trend } from '#lib/trend.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let selected = $state<number[]>([]);
	let busy = $state(false);

	const accounts = $derived(data.overview.ok ? data.overview.data.accounts : []);
	const accountName = $derived(new Map(accounts.map((account) => [account.apiId, account.name])));
	const today = $derived(
		new Date((data.overview.ok ? data.overview.data.now : Date.now() / 1000) * 1000)
			.toISOString()
			.slice(0, 10)
	);
	const pageIds = $derived(
		data.sources.ok ? data.sources.data.sources.map((s) => s.channelId) : []
	);
	const allSelected = $derived(pageIds.length > 0 && pageIds.every((id) => selected.includes(id)));
	const pages = $derived(
		data.sources.ok
			? Math.max(1, Math.ceil(data.sources.data.total / data.sources.data.pageSize))
			: 1
	);
	const number = new Intl.NumberFormat('en-US');

	// Paging or filtering swaps the rows; drop picks that are no longer shown so a
	// bulk action never touches channels the admin cannot see.
	$effect(() => {
		const shown = new Set(pageIds);
		const kept = untrack(() => selected).filter((id) => shown.has(id));
		if (kept.length !== untrack(() => selected).length) selected = kept;
	});

	function toggleAll(event: Event) {
		selected = (event.currentTarget as HTMLInputElement).checked ? [...pageIds] : [];
	}

	const healthTone = (account: { status: unknown; healthy: boolean }) =>
		account.status === null ? undefined : account.healthy ? 'ok' : 'bad';
	const healthText = (account: { status: unknown; healthy: boolean }) =>
		account.status === null
			? m.adminCollectorsNeverReported()
			: account.healthy
				? m.adminCollectorsHealthy()
				: m.adminCollectorsStale();
	const sourceLabel = (source: { displayName: string | null; channelName: string }) =>
		source.displayName || source.channelName;
</script>

<SeoHead
	title={m.adminNavCollectors()}
	description={m.adminCollectorsText()}
	path="/admin/collectors"
/>

<h1 class="text-2xl font-extrabold tracking-tight text-[var(--strong)] sm:text-3xl">
	{m.adminNavCollectors()}
</h1>
<p class="mt-1 text-sm text-[var(--muted)]">{m.adminCollectorsText()}</p>

<div class="mt-5 space-y-4">
	<AdminCard
		title={m.adminCollectorsAccounts()}
		icon={IconRadar}
		id="accounts"
		section={data.overview}
	>
		{#snippet children(overview)}
			{#if !overview.tables.status}
				<p class="admin-empty mb-3">{m.adminCollectorsNoStatus()}</p>
			{/if}
			{#if overview.accounts.length === 0}
				<p class="admin-empty">{m.adminCollectorsNoAccounts()}</p>
			{:else}
				<ul class="grid gap-3 md:grid-cols-2">
					{#each overview.accounts as account (account.apiId)}
						{const status = $derived(account.status)}
						{const percent = $derived(slotPercent(account.slotsUsed, status?.slotLimit ?? null))}
						{const days = $derived(fillDays(account.daily, today))}
						{const sample = $derived(missingSample(status?.missingSample))}
						<li class="collector-card" data-testid="collector-{account.apiId}">
							<div class="flex items-start gap-2">
								<span class="admin-dot mt-1.5" data-tone={healthTone(account)} aria-hidden="true"
								></span>
								<div class="min-w-0 flex-1">
									<p class="flex flex-wrap items-center gap-x-2 gap-y-1">
										<strong class="truncate text-[var(--strong)]">{account.name}</strong>
										{#if status?.premium}
											<span class="admin-pill" data-tone="warn">{m.adminCollectorsPremium()}</span>
										{/if}
									</p>
									<p class="truncate font-mono text-[11px] text-[var(--muted)]">
										{#if status?.username}@{status.username} ·
										{/if}{account.apiId}
									</p>
									<p class="mt-0.5 text-xs" data-tone={healthTone(account)}>
										<span class="font-semibold text-[var(--tone,var(--muted))]">
											{healthText(account)}
										</span>
										{#if status}
											<span class="text-[var(--muted)]">
												· {m.adminCollectorsUpdated({
													time: status.updatedAt ? formatDateTime(status.updatedAt * 1000) : '–'
												})}
											</span>
										{/if}
									</p>
								</div>
							</div>

							<div class="mt-3">
								<div class="flex justify-between text-xs">
									<span class="font-semibold text-[var(--muted)]">{m.adminCollectorsSlots()}</span>
									<span class="font-mono">
										{#if account.slotsUsed !== null && status?.slotLimit}
											{m.adminCollectorsSlotsValue({
												used: account.slotsUsed,
												limit: status.slotLimit
											})}
										{:else}—{/if}
									</span>
								</div>
								<div
									class="admin-meter mt-1"
									data-tone={slotTone(percent)}
									role="meter"
									aria-label={m.adminCollectorsSlots()}
									aria-valuemin="0"
									aria-valuemax="100"
									aria-valuenow={percent ?? 0}
								>
									<span style="width: {percent ?? 0}%"></span>
								</div>
							</div>

							<dl class="mt-3 grid grid-cols-3 gap-2 text-center">
								<div class="collector-count">
									<dt>{m.adminCollectorsActive()}</dt>
									<dd>{account.active}</dd>
								</div>
								<div class="collector-count">
									<dt>{m.adminCollectorsAssigned()}</dt>
									<dd>{account.assigned}</dd>
								</div>
								<div
									class="collector-count"
									data-tone={status?.sourcesMissing ? 'warn' : undefined}
								>
									<dt>{m.adminCollectorsMissing()}</dt>
									<dd>{status?.sourcesMissing ?? '—'}</dd>
								</div>
							</dl>
							{#if sample.length > 0}
								<p class="mt-2 text-xs break-words text-[var(--muted)]">
									{m.adminCollectorsMissingSample({ names: sample.join(', ') })}
								</p>
							{/if}

							<div class="mt-3">
								<div class="flex justify-between text-xs">
									<span class="font-semibold text-[var(--muted)]">{m.adminCollectorsPosts()}</span>
									<span class="font-mono">
										{m.adminCollectorsPostsTotal({ count: number.format(account.posts30d) })}
									</span>
								</div>
								<svg
									class="collector-spark mt-1"
									viewBox="0 0 120 28"
									preserveAspectRatio="none"
									role="img"
									aria-label="{m.adminCollectorsPosts()}: {m.adminCollectorsPostsTotal({
										count: number.format(account.posts30d)
									})}"
								>
									<polyline
										points={sparkline(days.map((day) => day.posts))}
										style:stroke={TREND_COLOUR[trend(days.map((day) => day.posts))]}
									/>
								</svg>
							</div>

							{#if status?.lastError}
								<p class="admin-unavailable mt-3 text-xs" role="note">
									<IconTriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
									<span class="min-w-0">
										<strong class="block">{m.adminCollectorsLastError()}</strong>
										<code class="block break-all opacity-80">{status.lastError}</code>
									</span>
								</p>
							{/if}
						</li>
					{/each}
				</ul>
				{#if overview.unassigned > 0}
					<p class="admin-empty mt-3">
						<a class="admin-link" href={sourcesHref({ ...data.filters, account: 'none' }, 0)}>
							{m.adminCollectorsUnassigned({ count: overview.unassigned })}
						</a>
					</p>
				{/if}
			{/if}
		{/snippet}
	</AdminCard>

	<AdminCard
		title={m.adminCollectorsRuns()}
		description={m.adminCollectorsRunsText()}
		icon={IconHistory}
		id="runs"
		section={data.overview}
	>
		{#snippet children(overview)}
			{#if overview.runs.length === 0}
				<p class="admin-empty">{m.adminCollectorsNoRuns()}</p>
			{:else}
				<!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard users must be able to scroll the table) -->
				<div class="admin-table-wrap" tabindex="0" role="region" aria-labelledby="runs">
					<table class="admin-table">
						<thead>
							<tr>
								<th scope="col">{m.adminCollectorsRunKind()}</th>
								<th scope="col">{m.adminCollectorsRunStarted()}</th>
								<th scope="col">{m.adminCollectorsRunDuration()}</th>
								<th scope="col" class="text-right">{m.adminCollectorsRunDone()}</th>
								<th scope="col" class="text-right">{m.adminCollectorsRunFailed()}</th>
								<th scope="col" class="text-right">{m.adminCollectorsRunAdded()}</th>
							</tr>
						</thead>
						<tbody>
							{#each overview.runs as run (`${run.kind}-${run.startedAt}`)}
								{const seconds = $derived(runSeconds(run))}
								<tr>
									<td class="font-semibold">{run.kind}</td>
									<td class="font-mono text-xs whitespace-nowrap">
										{run.startedAt ? formatDateTime(run.startedAt * 1000) : '–'}
									</td>
									<td class="font-mono text-xs whitespace-nowrap">
										{seconds === null ? m.adminCollectorsRunRunning() : formatSeconds(seconds)}
									</td>
									<td class="text-right font-mono text-xs">{run.done ?? '—'}</td>
									<td
										class="text-right font-mono text-xs"
										data-tone={run.failed ? 'bad' : undefined}
									>
										<span class="text-[var(--tone,inherit)]">{run.failed ?? '—'}</span>
									</td>
									<td class="text-right font-mono text-xs">{run.added ?? '—'}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		{/snippet}
	</AdminCard>

	<AdminCard
		title={m.adminCollectorsSources()}
		description={m.adminCollectorsSourcesText()}
		icon={IconListTree}
		id="sources"
	>
		{#snippet children()}
			<form
				method="GET"
				action="#sources"
				class="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:items-end"
				role="search"
				data-sveltekit-keepfocus
			>
				<label class="admin-field min-w-0">
					<span>{m.adminCollectorsSearch()}</span>
					<input
						name="q"
						type="search"
						class="admin-input"
						value={data.filters.q}
						maxlength="100"
						autocomplete="off"
						placeholder={m.adminCollectorsSearchHint()}
					/>
				</label>
				<label class="admin-field">
					<span>{m.adminCollectorsFilterAccount()}</span>
					<select name="account" class="admin-input" value={data.filters.account}>
						<option value="">{m.adminCollectorsAllAccounts()}</option>
						<option value="none">{m.adminCollectorsNoAccount()}</option>
						{#each accounts as account (account.apiId)}
							<option value={String(account.apiId)}>{account.name}</option>
						{/each}
					</select>
				</label>
				<label class="admin-field">
					<span>{m.adminCollectorsFilterState()}</span>
					<select name="active" class="admin-input" value={data.filters.active}>
						<option value="">{m.adminCollectorsAllStates()}</option>
						<option value="1">{m.adminCollectorsOnlyActive()}</option>
						<option value="0">{m.adminCollectorsOnlyInactive()}</option>
					</select>
				</label>
				<button type="submit" class="admin-button">
					<IconSearch class="size-4" aria-hidden="true" />
					{m.adminCollectorsFilter()}
				</button>
			</form>

			<div class="mt-4">
				{#if !data.sources.ok}
					<div class="admin-unavailable" role="status">
						{m.adminSectionUnavailable()} <code class="text-xs">{data.sources.error}</code>
					</div>
				{:else if data.sources.data.sources.length === 0}
					<p class="admin-empty">{m.adminCollectorsNoSources()}</p>
				{:else}
					{const list = $derived(data.sources.data)}
					<form
						method="POST"
						action="?/assign"
						use:enhance={() => {
							busy = true;
							return async ({ result, update }) => {
								await update({ reset: false });
								if (result.type === 'success') selected = [];
								busy = false;
							};
						}}
					>
						<div class="collector-bulk">
							<p id="sources-list" class="text-xs text-[var(--muted)]">
								{m.adminCollectorsCount({ count: list.total })}
								{#if selected.length > 0}
									· <strong>{m.adminCollectorsSelected({ count: selected.length })}</strong>
								{/if}
							</p>
							<div class="flex flex-wrap items-end gap-2">
								<label class="admin-field">
									<span>{m.adminCollectorsMoveSelected()}</span>
									<select name="apiId" class="admin-input" required>
										<option value="">{m.adminCollectorsChooseAccount()}</option>
										{#each accounts as account (account.apiId)}
											<option value={String(account.apiId)}>{account.name}</option>
										{/each}
									</select>
								</label>
								<button type="submit" class="admin-button" disabled={busy}>
									<IconArrowRightLeft class="size-4" aria-hidden="true" />
									{m.adminCollectorsMove()}
								</button>
							</div>
						</div>

						<!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard users must be able to scroll the table) -->
						<div
							class="admin-table-wrap mt-3"
							tabindex="0"
							role="region"
							aria-labelledby="sources-list"
						>
							<table class="admin-table">
								<thead>
									<tr>
										<th scope="col" class="w-8">
											<input
												type="checkbox"
												class="collector-check"
												checked={allSelected}
												onchange={toggleAll}
												aria-label={m.adminCollectorsSelectAll()}
											/>
										</th>
										<th scope="col">{m.adminCollectorsSource()}</th>
										<th scope="col">{m.adminCollectorsState()}</th>
										<th scope="col" class="text-right">{m.adminCollectorsSubscribers()}</th>
										<th scope="col" class="text-right">{m.adminCollectorsPerDay()}</th>
										<th scope="col">{m.adminCollectorsAccount()}</th>
									</tr>
								</thead>
								<tbody>
									{#each list.sources as source (source.channelId)}
										{const label = $derived(sourceLabel(source))}
										<tr>
											<td>
												<input
													type="checkbox"
													class="collector-check"
													name="channel"
													value={source.channelId}
													bind:group={selected}
													aria-label={m.adminCollectorsSelect({ name: label })}
												/>
											</td>
											<td class="max-w-64">
												<span class="block truncate font-semibold">{label}</span>
												<span class="block truncate font-mono text-[11px] text-[var(--muted)]">
													{#if source.username}@{source.username} ·
													{/if}{source.channelId}
												</span>
											</td>
											<td>
												<span class="flex flex-wrap gap-1">
													<span class="admin-pill" data-tone={source.active ? 'ok' : undefined}>
														{source.active
															? m.adminCollectorsActive()
															: m.adminCollectorsInactive()}
													</span>
													{#if source.missing}
														<span class="admin-pill" data-tone="warn">
															{m.adminCollectorsMissing()}
														</span>
													{/if}
												</span>
											</td>
											<td class="text-right font-mono text-xs">
												{source.subscribers === null ? '—' : number.format(source.subscribers)}
											</td>
											<td class="text-right font-mono text-xs">
												{source.postsPerDay === null ? '—' : source.postsPerDay.toFixed(1)}
											</td>
											<td>
												<span class="flex items-center gap-1.5">
													<label class="min-w-0">
														<span class="sr-only">{m.adminCollectorsMoveTo({ name: label })}</span>
														<select
															name="to-{source.channelId}"
															class="admin-input collector-row-select"
															value={source.apiId === null ? '' : String(source.apiId)}
														>
															{#if source.apiId === null}
																<option value="">{m.adminCollectorsNoAccount()}</option>
															{:else if !accountName.has(source.apiId)}
																<option value={String(source.apiId)}>{source.apiId}</option>
															{/if}
															{#each accounts as account (account.apiId)}
																<option value={String(account.apiId)}>{account.name}</option>
															{/each}
														</select>
													</label>
													<button
														type="submit"
														class="admin-button-quiet"
														formaction="?/move"
														formnovalidate
														name="move"
														value={source.channelId}
														disabled={busy}
													>
														{m.adminCollectorsMove()}
													</button>
												</span>
											</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					</form>
					<ActionNotice result={form as AdminActionResult | null} />

					{#if pages > 1}
						<nav
							class="mt-3 flex items-center justify-between gap-2 text-sm"
							aria-label={m.adminCollectorsSources()}
						>
							{#if list.page > 0}
								<a class="admin-button-quiet" href={sourcesHref(data.filters, list.page - 1)}>
									{m.adminCollectorsPrevious()}
								</a>
							{:else}<span></span>{/if}
							<span class="text-xs text-[var(--muted)]">
								{m.adminCollectorsPage({ page: list.page + 1, pages })}
							</span>
							{#if list.page + 1 < pages}
								<a class="admin-button-quiet" href={sourcesHref(data.filters, list.page + 1)}>
									{m.adminCollectorsNext()}
								</a>
							{:else}<span></span>{/if}
						</nav>
					{/if}
				{/if}
			</div>
		{/snippet}
	</AdminCard>
</div>

<style>
	.collector-card {
		border-radius: 0.875rem;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0.875rem 1rem;
	}
	.collector-count {
		border-radius: 0.625rem;
		background: var(--card);
		padding: 0.375rem 0.25rem;
	}
	.collector-count dt {
		font-size: 0.7rem;
		font-weight: 600;
		color: var(--muted);
	}
	.collector-count dd {
		font-family: var(--font-mono, ui-monospace, monospace);
		font-size: 1.125rem;
		font-weight: 700;
		color: var(--tone, var(--strong));
	}
	.collector-spark {
		display: block;
		width: 100%;
		height: 2rem;
		overflow: visible;
	}
	.collector-spark polyline {
		fill: none;
		stroke: var(--accent);
		stroke-width: 1.5;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
	.collector-bulk {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.75rem;
	}
	.collector-check {
		width: 1.125rem;
		height: 1.125rem;
		accent-color: var(--accent);
	}
	.collector-row-select {
		min-width: 8rem;
		padding-block: 0.25rem;
	}
</style>
