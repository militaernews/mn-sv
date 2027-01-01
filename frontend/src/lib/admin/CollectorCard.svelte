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

<li
	class={[
		'min-w-0 rounded-card border bg-card p-5 shadow-[0_12px_36px_#0000000d] max-[26rem]:p-4 flex flex-col gap-4',
		worst ? 'border-[color-mix(in_oklab,var(--tone)_55%,var(--line))]' : 'border-line'
	]}
	data-testid="collector-{account.apiId}"
	data-tone={worst}
>
	<header class="flex items-start gap-3">
		<div class="min-w-0">
			<h3 class="text-[1.0625rem] font-extrabold [overflow-wrap:anywhere] text-strong">
				{account.name}
			</h3>
			<p
				class="flex flex-wrap gap-x-2 font-mono text-[0.6875rem] [overflow-wrap:anywhere] text-muted"
			>
				{#if status?.username}<span>@{status.username}</span>{/if}
				<span>{account.apiId}</span>
			</p>
		</div>
		<div class="ml-auto text-right">
			<p class="flex flex-wrap justify-end gap-1">
				{#if status?.premium}
					<span
						class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
						data-tone="info">{m.adminCollectorsPremium()}</span
					>
				{/if}
				<span
					class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
					data-tone={stands.tone}>{stands.text}</span
				>
			</p>
			{#if reportedAt}
				<time
					class="mt-1 block text-xs text-muted"
					datetime={new Date(reportedAt).toISOString()}
					title={formatDateTime(reportedAt)}
				>
					{m.adminCollectorsUpdated({ time: ago(reportedAt, now, locale) })}
				</time>
			{/if}
		</div>
	</header>

	{#if notes.length}
		<ul
			class="grid gap-2.5 rounded-xl bg-page-2 px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-ink"
		>
			{#each notes as note (note.kind)}
				{const Icon = $derived(
					note.kind === 'wait'
						? IconHourglass
						: note.kind === 'never'
							? IconCircleDashed
							: IconTriangleAlert
				)}
				<li class="flex gap-2" data-tone={note.tone}>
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
							<span class="flex flex-wrap gap-x-3.5 text-muted">
								{#each note.names as name (name)}<a
										class="py-1 font-semibold [overflow-wrap:anywhere] text-accent hover:underline hover:underline-offset-[3px] [@media(pointer:coarse)]:py-[0.8rem]"
										href={find(name)}>{name}</a
									>{/each}
								{#if note.count > note.names.length && note.names.length}…{/if}
							</span>
						{:else if note.kind === 'wait'}
							{m.adminCollectorsWait({ time: span(note.seconds, locale) })}
							<code class="mt-0.5 block text-xs [overflow-wrap:anywhere] text-muted"
								>{note.text}</code
							>
						{:else}
							<strong>{m.adminCollectorsLastError()}</strong>
							<code class="mt-0.5 block text-xs [overflow-wrap:anywhere] text-muted"
								>{note.text}</code
							>
							{#if note.name}
								<span class="flex flex-wrap gap-x-3.5 text-muted">
									<a
										class="py-1 font-semibold [overflow-wrap:anywhere] text-accent hover:underline hover:underline-offset-[3px] [@media(pointer:coarse)]:py-[0.8rem]"
										href={find(note.name)}>{m.adminCollectorsFind({ name: `@${note.name}` })}</a
									>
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
				<span class="font-semibold text-ink">{m.adminCollectorsPosts()}</span>
				<strong class="ml-auto text-strong tabular-nums">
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
		<p class="text-sm text-muted">{m.adminCollectorsNoPosts()}</p>
	{/if}

	{#if account.assigned > 0}
		<a
			class="btn mt-auto h-auto min-h-11 whitespace-normal rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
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
