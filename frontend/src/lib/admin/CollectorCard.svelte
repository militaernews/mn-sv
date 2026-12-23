<script lang="ts">
	/** One collector account: what is wrong with it and what helps, how much room it has, what it
	 *  collected day by day and the way to its sources. */
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconCircleDashed from '~icons/lucide/circle-dashed';
	import IconHourglass from '~icons/lucide/hourglass';
	import IconTriangleAlert from '~icons/lucide/triangle-alert';
	import { ago, span } from '#lib/convert/time.js';
	import { formatDate, formatDateTime } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import BarChart from './BarChart.svelte';
	import LoadMeter from './LoadMeter.svelte';
	import {
		accountNotes,
		fillDays,
		freeSlots,
		SLOTS_BAD,
		SLOTS_WARN,
		slotPercent,
		sourcesHref,
		type AccountRow
	} from './collectors.js';

	let {
		account,
		best,
		now,
		at = $bindable(null)
	}: {
		account: AccountRow;
		/** The account new sources fit best into. */
		best?: AccountRow;
		/** The clock of the server the figures come from, in milliseconds. */
		now: number;
		/** The day somebody points at, in the charts of all accounts. */
		at?: number | null;
	} = $props();

	const locale = $derived(localeState.value);
	const status = $derived(account.status);
	const today = $derived(new Date(now).toISOString().slice(0, 10));
	const notes = $derived(accountNotes(account, today));
	const free = $derived(freeSlots(account));
	const reportedAt = $derived((status?.updatedAt ?? 0) * 1000);
	const series = $derived(
		fillDays(account.daily, today).map(({ day, posts }) => ({ date: day, count: posts }))
	);

	const stands = $derived(
		!status
			? { tone: undefined, text: m.adminCollectorsNeverReported() }
			: account.healthy
				? { tone: 'ok', text: m.adminCollectorsHealthy() }
				: { tone: 'bad', text: m.adminCollectorsSilent() }
	);
	const worst = $derived(
		(['bad', 'warn'] as const).find((tone) => notes.some((note) => note.tone === tone))
	);
	/** A name from an error or a sample, looked up in the list of sources. */
	const find = (name: string) =>
		sourcesHref({ q: name.replace(/^@/, ''), account: '', active: '', page: 0 }, 0);
</script>

<li class="admin-card collector" data-testid="collector-{account.apiId}" data-tone={worst}>
	<header>
		<div class="min-w-0">
			<h3>{account.name}</h3>
			<p class="ids">
				{#if status?.username}<span>@{status.username}</span>{/if}
				<span>{account.apiId}</span>
			</p>
		</div>
		<div class="ml-auto text-right">
			<p class="flex flex-wrap justify-end gap-1">
				{#if status?.premium}
					<span class="admin-pill" data-tone="info">{m.adminCollectorsPremium()}</span>
				{/if}
				<span class="admin-pill" data-tone={stands.tone}>{stands.text}</span>
			</p>
			{#if reportedAt}
				<time
					class="mt-1 block text-xs text-[var(--muted)]"
					datetime={new Date(reportedAt).toISOString()}
					title={formatDateTime(reportedAt)}
				>
					{m.adminCollectorsUpdated({ time: ago(reportedAt, now, locale) })}
				</time>
			{/if}
		</div>
	</header>

	{#if notes.length}
		<ul class="notes">
			{#each notes as note (note.kind)}
				{const Icon = $derived(
					note.kind === 'wait'
						? IconHourglass
						: note.kind === 'never'
							? IconCircleDashed
							: IconTriangleAlert
				)}
				<li data-tone={note.tone}>
					<Icon class="mt-0.5 size-4 shrink-0 text-[var(--tone,var(--muted))]" aria-hidden="true" />
					<div class="min-w-0">
						{#if note.kind === 'silent'}
							{#if !note.postsToday}{m.adminCollectorsNoToday()}{/if}
							{#if note.sources}{m.adminCollectorsStaysSilent()}{/if}
						{:else if note.kind === 'never'}
							{note.sources ? m.adminCollectorsNotStarted() : m.adminCollectorsUnused()}
						{:else if note.kind === 'quiet'}
							{m.adminCollectorsQuiet({ day: formatDate(note.since) })}
						{:else if note.kind === 'full'}
							{best && best.apiId !== account.apiId
								? m.adminCollectorsNearlyFull({ name: best.name })
								: m.adminCollectorsAllFull()}
						{:else if note.kind === 'missing'}
							<strong>{m.adminCollectorsNotJoined({ count: full(note.count, locale) })}</strong>
							<span class="names">
								{#each note.names as name (name)}<a href={find(name)}>{name}</a>{/each}
								{#if note.count > note.names.length && note.names.length}…{/if}
							</span>
						{:else if note.kind === 'wait'}
							{m.adminCollectorsWait({ time: span(note.seconds, locale) })}
							<code>{note.text}</code>
						{:else}
							<strong>{m.adminCollectorsLastError()}</strong>
							<code>{note.text}</code>
							{#if note.name}
								<span class="names">
									<a href={find(note.name)}>{m.adminCollectorsFind({ name: `@${note.name}` })}</a>
								</span>
							{/if}
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	{/if}

	{#if status}
		<LoadMeter
			label={m.adminCollectorsSlots()}
			percent={slotPercent(account.slotsUsed, status.slotLimit)}
			warn={SLOTS_WARN}
			bad={SLOTS_BAD}
			detail={free === null
				? undefined
				: `${m.adminSlotsFree({ count: full(free, locale) })} · ${m.adminCollectorsSlotsValue({
						used: full(account.slotsUsed!, locale),
						limit: full(status.slotLimit!, locale)
					})}`}
		/>
	{/if}

	{#if account.posts30d > 0}
		<div>
			<p class="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
				<span class="font-semibold text-[var(--ink)]">{m.adminCollectorsPosts()}</span>
				<strong class="ml-auto text-[var(--strong)] tabular-nums">
					{full(account.posts30d, locale)}
				</strong>
			</p>
			<BarChart
				{series}
				label="{account.name}: {m.adminCollectorsPosts()}"
				unit={m.nmPosts()}
				{today}
				height={64}
				bind:at
			/>
		</div>
	{:else if status}
		<p class="text-sm text-[var(--muted)]">{m.adminCollectorsNoPosts()}</p>
	{/if}

	{#if account.assigned > 0}
		<a
			class="admin-button-quiet own"
			href={sourcesHref({ q: '', account: String(account.apiId), active: '', page: 0 }, 0)}
		>
			{m.adminCollectorsOwn({
				active: full(account.active, locale),
				total: full(account.assigned, locale)
			})}
			<IconArrowRight class="ml-auto size-4 shrink-0" aria-hidden="true" />
		</a>
	{/if}
</li>

<style>
	.collector {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
	/* A problem is seen from the edge of the card before anything is read. */
	.collector[data-tone] {
		border-color: color-mix(in oklab, var(--tone) 55%, var(--line));
	}
	header {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
	}
	h3 {
		font-size: 1.0625rem;
		font-weight: 800;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	.ids {
		display: flex;
		flex-wrap: wrap;
		column-gap: 0.5rem;
		font-family: var(--font-mono, monospace);
		font-size: 0.6875rem;
		color: var(--muted);
		overflow-wrap: anywhere;
	}
	.notes {
		display: grid;
		gap: 0.625rem;
		border-radius: 0.75rem;
		background: var(--bg-2);
		padding: 0.75rem 0.875rem;
		font-size: 0.8125rem;
		line-height: 1.45;
		color: var(--ink);
	}
	.notes li {
		display: flex;
		gap: 0.5rem;
	}
	.notes code {
		display: block;
		margin-top: 0.125rem;
		font-size: 0.75rem;
		overflow-wrap: anywhere;
		color: var(--muted);
	}
	.names {
		display: flex;
		flex-wrap: wrap;
		column-gap: 0.875rem;
		color: var(--muted);
	}
	.names a {
		padding-block: 0.25rem;
		font-weight: 600;
		overflow-wrap: anywhere;
		color: var(--accent);
	}
	/* A finger needs 44 px, and names may stand on two lines: real room, nothing overlaps. */
	@media (pointer: coarse) {
		.names a {
			padding-block: 0.8rem;
		}
	}
	.names a:hover {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	/* Cards of one row have different lengths; the way to the sources stays at the end. */
	.own {
		margin-top: auto;
		white-space: normal;
	}
</style>
