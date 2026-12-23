<script lang="ts">
	/** What the sources posted in a window: how much, compared with the time before, and what
	 *  stands out. Picking something that stands out shows where it is in the chart. */
	import IconForward from '~icons/lucide/forward';
	import IconLow from '~icons/lucide/moon';
	import IconPeak from '~icons/lucide/mountain';
	import IconRhythm from '~icons/lucide/calendar-days';
	import IconWeek from '~icons/lucide/calendar-range';
	import CountUp from '#lib/CountUp.svelte';
	import FilterChips from '#lib/FilterChips.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { Range } from '#lib/ranges.js';
	import type { NavIcon } from '#lib/sitePages.js';
	import { compact, full } from '../format.js';
	import { monthLabel } from '../history.js';
	import {
		against,
		bucketFor,
		columnsOf,
		factsOf,
		meanOf,
		roofOf,
		type Before,
		type Fact,
		type FactId,
		type Slot
	} from './figures.js';
	import Panel from './Panel.svelte';

	interface Props {
		id: string;
		slots: Slot[];
		range: Range;
		options: Range[];
		/** The time before the window; it arrives later than the rest. */
		before: Promise<Before | null>;
		/** Loads another window; done when it is there. */
		onrange: (range: Range) => Promise<unknown>;
	}
	let { id, slots, range, options, before, onrange }: Props = $props();

	const locale = $derived(localeState.value);
	const n = (value: number) => full(Math.round(value), locale);
	const percent = $derived(
		new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 })
	);
	const off = (change: number) => percent.format(Math.abs(change));

	const hourly = $derived(range === '24h');
	const total = $derived(slots.reduce((sum, slot) => sum + slot.posts, 0));
	const forwards = $derived(slots.reduce((sum, slot) => sum + slot.forwards, 0));
	const mean = $derived(meanOf(slots, hourly));

	const bucket = $derived(bucketFor(slots.length, hourly));
	const columns = $derived(
		columnsOf(slots, bucket).map((column) => ({
			...column,
			height: column.posts / column.length,
			// Forwards are part of the posts, so they stand on top of the own ones.
			passed: Math.min(column.forwards, column.posts) / column.length
		}))
	);
	const top = $derived(roofOf(Math.max(mean, ...columns.map((column) => column.height))));

	const withYear = $derived(
		new Set(columns.map((column) => new Date(column.at * 1000).getUTCFullYear())).size > 1
	);
	const dayFormat = $derived(
		new Intl.DateTimeFormat(locale, {
			weekday: bucket === 'day' ? 'short' : undefined,
			day: 'numeric',
			month: 'short',
			year: withYear ? 'numeric' : undefined,
			timeZone: 'UTC'
		})
	);
	const hourFormat = $derived(
		new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
	);
	const shortFormat = $derived(
		new Intl.DateTimeFormat(locale, {
			day: bucket === 'month' ? undefined : 'numeric',
			month: 'short',
			year: withYear ? '2-digit' : undefined,
			timeZone: 'UTC'
		})
	);
	const weekday = $derived(new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }));
	const when = (at: number) => {
		if (bucket === 'hour') return `${hourFormat.format(at * 1000)} UTC`;
		if (bucket === 'month') return monthLabel(at, locale);
		const day = dayFormat.format(at * 1000);
		return bucket === 'week' ? m.statsWeekFrom({ date: day }) : day;
	};
	const dayOf = (at: number) =>
		hourly ? `${hourFormat.format(at * 1000)} UTC` : dayFormat.format(at * 1000);

	/** A few dates below the chart; on narrow screens every other one is left out. */
	const ticks = $derived(
		[0, 0.25, 0.5, 0.75, 1]
			.map((share) => Math.round(share * (columns.length - 1)))
			.filter((at, i, all) => all.indexOf(at) === i)
	);

	/* What stands out. */
	const facts = $derived(factsOf(slots, hourly));
	const FACTS: Record<
		FactId,
		{ icon: NavIcon; label: () => string; value: (f: Fact) => string; note: (f: Fact) => string }
	> = {
		week: {
			icon: IconWeek,
			label: m.statsFactWeek,
			value: ({ value }) => n(value),
			note: ({ change }) =>
				change === null || Math.abs(change) < 0.03
					? m.statsFactWeekSame()
					: change > 0
						? m.statsFactWeekMore({ percent: off(change) })
						: m.statsFactWeekFewer({ percent: off(change) })
		},
		peak: {
			icon: IconPeak,
			label: () => (hourly ? m.statsBusiestHour() : m.statsBusiestDay()),
			value: (fact) => dayOf(slots[fact.slots[0]].at),
			note: (fact) => `${n(fact.value)}, ${offMean(fact.change)}`
		},
		low: {
			icon: IconLow,
			label: m.statsQuietestHour,
			value: (fact) => dayOf(slots[fact.slots[0]].at),
			note: (fact) => `${n(fact.value)}, ${offMean(fact.change)}`
		},
		rhythm: {
			icon: IconRhythm,
			label: m.statsFactRhythm,
			value: (fact) => weekday.format(slots[fact.slots[0]].at * 1000),
			note: (fact) => offMean(fact.change)
		},
		forwards: {
			icon: IconForward,
			label: m.statsFactForwards,
			value: ({ value }) => percent.format(value / total),
			note: ({ value }) => m.statsFactForwardsNote({ count: n(value) })
		}
	};
	function offMean(change: number | null) {
		if (change === null || Math.abs(change) < 0.03) return m.statsAtMean();
		return change > 0
			? m.statsAboveMean({ percent: off(change) })
			: m.statsBelowMean({ percent: off(change) });
	}

	let picked = $state<FactId | null>(null);
	/** Under the pointer: a look before picking it. */
	let looked = $state<FactId | null>(null);
	const lit = $derived(facts.find((fact) => fact.id === (looked ?? picked)) ?? null);
	const marked = $derived.by(() => {
		const about = lit?.slots;
		if (!about?.length) return null;
		return new Set(
			columns.flatMap(({ from, length }, i) =>
				about.some((slot) => slot >= from && slot < from + length) ? [i] : []
			)
		);
	});

	/* One column, by pointer or by keyboard; the latest one without either. */
	let pointed = $state<number | null>(null);
	const at = $derived(Math.min(pointed ?? columns.length - 1, columns.length - 1));
	const shown = $derived(columns[at]);
	function point(event: PointerEvent & { currentTarget: HTMLElement }) {
		const { left, width } = event.currentTarget.getBoundingClientRect();
		const index = Math.floor(((event.clientX - left) / width) * columns.length);
		pointed = Math.min(columns.length - 1, Math.max(0, index));
	}
	function onkeydown(event: KeyboardEvent) {
		const goal: Record<string, number> = {
			ArrowLeft: at - 1,
			ArrowRight: at + 1,
			PageUp: at - 7,
			PageDown: at + 7,
			Home: 0,
			End: columns.length - 1
		};
		if (event.key === 'Escape' && pointed !== null) pointed = null;
		else if (event.key in goal)
			pointed = Math.min(columns.length - 1, Math.max(0, goal[event.key]));
		else return;
		event.preventDefault();
	}

	/* Another window: the choice shows at once, the figures follow. */
	let wanted = $state<Range | null>(null);
	async function choose(next: Range) {
		if (next === range) return;
		wanted = next;
		pointed = null;
		picked = null;
		await onrange(next);
		if (wanted === next) wanted = null;
	}
	const COLUMN = {
		hour: m.statsColumnHour,
		day: m.statsColumnDay,
		week: m.statsColumnWeek,
		month: m.statsColumnMonth
	};
	const NARROW = 40;
</script>

{#snippet windows()}
	<FilterChips
		label={m.rangeLabel()}
		options={options.map((option) => ({
			id: option,
			label: option === 'all' ? m.rangeAll() : option
		}))}
		small
		bind:value={() => wanted ?? range, (next) => void choose(next)}
	/>
{/snippet}

<Panel {id} title={m.statsPosted()} choices={windows}>
	{#if !total}
		<p class="none">{m.statsNoActivity()}</p>
	{:else}
		<div class={['content', wanted && 'waiting']} aria-busy={wanted !== null}>
			<p class="sum">
				<strong><CountUp value={total} format={(value) => n(value)} /></strong>
				<span>
					{hourly
						? m.statsPosted24h()
						: range === 'all'
							? m.statsPostedSince({ date: dayFormat.format(slots[0].at * 1000) })
							: m.statsPostedDays({ days: slots.length })}{#await before then usual}
						{const change = $derived(usual && against(mean, usual.mean))}
						{#if change !== null && usual}<span class="against"
								>, <b
									>{Math.abs(change) < 0.03
										? m.statsSameAsBefore({ days: slots.length })
										: change > 0
											? m.statsMoreThanBefore({ percent: off(change), days: slots.length })
											: m.statsFewerThanBefore({ percent: off(change), days: slots.length })}</b
								></span
							>{/if}{/await}
				</span>
			</p>

			<div class="split">
				<div class="figure">
					<p class="readout" aria-hidden="true">
						<b>{when(shown.at)}</b>
						<span class="all"
							><strong>{n(shown.height)}</strong>
							{bucket === 'hour' || bucket === 'day' ? m.statsReadPosts() : m.statsReadMean()}</span
						>
						<span
							><i class="own"></i>{m.statsOwnPosts()} <b>{n(shown.height - shown.passed)}</b></span
						>
						<span><i class="passed"></i>{m.statsForwards()} <b>{n(shown.passed)}</b></span>
					</p>
					<div class="frame">
						<div class="scale" aria-hidden="true">
							{#each [1, 0.5, 0] as share (share)}
								<span style:top="{(1 - share) * 100}%">{compact(top * share, locale)}</span>
							{/each}
						</div>
						<div
							class={[
								'plot',
								lit?.id === 'forwards' && 'only-passed',
								columns.length > NARROW && 'dense'
							]}
							role="slider"
							tabindex="0"
							aria-label={COLUMN[bucket]()}
							aria-valuemin={0}
							aria-valuemax={columns.length - 1}
							aria-valuenow={at}
							aria-valuetext="{when(shown.at)}: {n(shown.height)}. {m.statsOwnPosts()}: {n(
								shown.height - shown.passed
							)}. {m.statsForwards()}: {n(shown.passed)}."
							onpointermove={point}
							onpointerdown={point}
							onpointerleave={(event) => event.pointerType === 'mouse' && (pointed = null)}
							{onkeydown}
						>
							{#each [0, 50] as line (line)}<span class="grid-line" style:top="{line}%"
								></span>{/each}
							{#key bucket + slots.length}
								{#each columns as column, i (column.at)}
									<span
										class={[
											'column',
											pointed === i && 'on',
											(marked ? !marked.has(i) : pointed !== null && pointed !== i) && 'back'
										]}
										style:--turn="{(i / columns.length) * 320}ms"
									>
										<span class="passed" style:height="{(column.passed / top) * 100}%"></span>
										<span
											class="own"
											style:height="{((column.height - column.passed) / top) * 100}%"
										></span>
									</span>
								{/each}
							{/key}
							<span class="mean" style:bottom="{(mean / top) * 100}%"></span>
						</div>
						<div class="ticks" aria-hidden="true">
							{#each ticks as tick, i (tick)}
								<span
									class={[i % 2 && 'extra']}
									style:left="{((tick + 0.5) / columns.length) * 100}%"
									>{bucket === 'hour'
										? hourFormat.format(columns[tick].at * 1000)
										: shortFormat.format(columns[tick].at * 1000)}</span
								>
							{/each}
						</div>
					</div>
					<p class="key"><i aria-hidden="true"></i>{m.statsMean({ count: n(mean) })}</p>
				</div>

				{#if facts.length}
					<div class="facts" role="group" aria-label={m.statsFactsLabel()}>
						{#each facts as fact (fact.id)}
							{const { icon: Icon, label, value, note } = $derived(FACTS[fact.id])}
							<button
								type="button"
								class={['fact', picked === fact.id && 'picked']}
								aria-pressed={picked === fact.id}
								onclick={() => (picked = picked === fact.id ? null : fact.id)}
								onpointerenter={(event) => {
									if (event.pointerType === 'mouse') looked = fact.id;
								}}
								onpointerleave={() => (looked = null)}
							>
								<span class="what"><Icon class="size-4" aria-hidden="true" />{label()}</span>
								<strong>{value(fact)}</strong>
								<span class="how">{note(fact)}</span>
							</button>
						{/each}
					</div>
				{/if}
			</div>

			<details>
				<summary>{m.nmEngTable()}</summary>
				<!-- A region that scrolls has to be reachable by keyboard. -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div class="sheet" role="region" tabindex="0" aria-label={COLUMN[bucket]()}>
					<table>
						<thead>
							<tr>
								<th scope="col">{m.nmEngPeriodCol()}</th>
								<th scope="col">{m.statsPublished()}</th>
								<th scope="col">{m.statsOwnPosts()}</th>
								<th scope="col">{m.statsForwards()}</th>
							</tr>
						</thead>
						<tbody>
							{#each columns.toReversed() as column (column.at)}
								<tr>
									<th scope="row">{when(column.at)}</th>
									<td>{n(column.posts)}</td>
									<td>{n(column.posts - column.forwards)}</td>
									<td>{n(column.forwards)}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</details>
			{#if wanted}<p class="sr-only" role="status">{m.statsWait()}</p>{/if}
			<p class="sr-only">{m.statsPublished()}: {n(total)}. {m.statsForwards()}: {n(forwards)}.</p>
		</div>
	{/if}
</Panel>

<style>
	.none {
		margin-top: 1rem;
		font-size: 0.925rem;
		color: var(--muted);
	}
	.content {
		transition: opacity 150ms ease;
	}
	.waiting {
		opacity: 0.45;
	}
	.sum {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.7rem;
		margin-top: 1rem;
		font-size: 0.975rem;
		line-height: 1.45;
		color: var(--ink);
	}
	.sum strong {
		font-size: clamp(2.1rem, 1.6rem + 2.2vw, 3rem);
		font-weight: 800;
		line-height: 1.1;
		letter-spacing: -0.01em;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.sum > span {
		min-width: 0;
		flex: 1 1 14rem;
		text-wrap: pretty;
	}
	.sum b {
		font-weight: 700;
		color: var(--strong);
	}
	.split {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.1rem 1.75rem;
		margin-top: 0.9rem;
	}
	.figure {
		min-width: 0;
		container-type: inline-size;
	}
	.readout {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.1rem 1rem;
		/* Two lines on phones, whatever is pointed at: the chart must not jump. */
		min-height: 3rem;
		font-size: 0.85rem;
		color: var(--muted);
	}
	.readout b {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.readout > b {
		min-width: 6.5rem;
	}
	.readout .all {
		flex: 1 1 auto;
	}
	.readout strong {
		font-size: 1.05rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.readout i {
		display: inline-block;
		width: 0.65rem;
		height: 0.65rem;
		margin-right: 0.4rem;
		border-radius: 3px;
	}
	.own {
		background: var(--nm-c1);
	}
	.passed {
		background: var(--nm-c2);
	}
	.frame {
		display: grid;
		grid-template-columns: 2.7rem minmax(0, 1fr);
		margin-top: 0.9rem;
	}
	.scale {
		position: relative;
	}
	.scale span {
		position: absolute;
		left: 0;
		transform: translateY(-50%);
		font-size: 0.72rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.plot {
		position: relative;
		display: flex;
		height: 11rem;
		border-bottom: 1px solid var(--line);
		cursor: crosshair;
		touch-action: pan-y;
	}
	.plot:focus-visible {
		border-radius: 0.3rem;
		outline: 2px solid var(--accent);
		outline-offset: 6px;
	}
	.grid-line {
		position: absolute;
		inset-inline: 0;
		border-top: 1px solid color-mix(in srgb, var(--line) 75%, transparent);
	}
	.column {
		position: relative;
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 2px;
		padding-inline: 1px;
		transform-origin: bottom;
		transition: opacity 140ms ease;
	}
	.column > span {
		width: 100%;
		max-width: 1.5rem;
		transition: opacity 140ms ease;
	}
	.column > .passed {
		border-radius: 4px 4px 0 0;
	}
	/* Ninety columns on a phone: no room for gaps. */
	.dense .column {
		gap: 1px;
		padding-inline: 0.5px;
	}
	.dense .column > .passed {
		border-radius: 2px 2px 0 0;
	}
	.back {
		opacity: 0.32;
	}
	.only-passed .own {
		opacity: 0.25;
	}
	.mean {
		position: absolute;
		inset-inline: 0;
		border-top: 1.5px dashed var(--strong);
		opacity: 0.55;
		pointer-events: none;
	}
	.ticks {
		position: relative;
		grid-column: 2;
		height: 1.3rem;
		margin-top: 0.45rem;
	}
	.ticks span {
		position: absolute;
		transform: translateX(-50%);
		font-size: 0.72rem;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		color: var(--muted);
	}
	.ticks span:first-child {
		left: 0 !important;
		transform: none;
	}
	.ticks span:last-child:not(:first-child) {
		right: 0;
		left: auto !important;
		transform: none;
	}
	.extra {
		display: none;
	}
	@container (width >= 28rem) {
		.extra {
			display: inline;
		}
		.readout {
			min-height: 1.6rem;
		}
	}
	.key {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-left: 2.7rem;
		font-size: 0.78rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.key i {
		width: 1.2rem;
		border-top: 1.5px dashed var(--strong);
		opacity: 0.6;
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
		gap: 0.5rem;
	}
	.fact {
		display: grid;
		min-width: 0;
		align-content: start;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		padding: 0.65rem 0.8rem;
		text-align: left;
		line-height: 1.35;
		color: var(--muted);
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			transform 150ms ease;
	}
	.fact:hover {
		border-color: var(--accent);
	}
	.fact:active {
		transform: scale(0.985);
	}
	.fact:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.what {
		display: flex;
		gap: 0.4rem;
	}
	.what > :global(svg) {
		flex: none;
		color: var(--accent);
	}
	.what,
	.how {
		font-size: 0.8rem;
	}
	.fact strong {
		font-size: 1.05rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.picked {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	details {
		margin-top: 0.5rem;
		font-size: 0.85rem;
	}
	summary {
		display: inline-flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		font-weight: 700;
		color: var(--accent);
	}
	.sheet {
		max-height: 18rem;
		overflow: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
	}
	th,
	td {
		border-top: 1px solid var(--line);
		padding: 0.35rem 0.5rem;
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	th:first-child {
		text-align: left;
		font-weight: 600;
	}
	thead th {
		position: sticky;
		top: 0;
		border: 0;
		background: var(--card);
		color: var(--strong);
	}
	@media (width >= 64rem) {
		.split {
			grid-template-columns: minmax(0, 1fr) 17rem;
		}
		.facts {
			grid-template-columns: minmax(0, 1fr);
		}
		.plot {
			height: 15rem;
		}
	}
	/* The columns rise one after the other, all within half a second. */
	@media (prefers-reduced-motion: no-preference) {
		.column {
			animation: rise 380ms cubic-bezier(0.2, 0.8, 0.3, 1) backwards;
			animation-delay: var(--turn);
		}
	}
	@keyframes rise {
		from {
			transform: scaleY(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.content,
		.column,
		.column > span,
		.fact {
			transition: none;
		}
		.fact:active {
			transform: none;
		}
	}
</style>
