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
		<p class="mt-4 text-[0.925rem] text-muted">{m.statsNoActivity()}</p>
	{:else}
		<div
			class={[
				'transition-opacity duration-150 ease-[ease] motion-reduce:transition-none',
				wanted && 'opacity-45'
			]}
			aria-busy={wanted !== null}
		>
			<p
				class="mt-4 flex flex-wrap items-baseline gap-x-[0.7rem] gap-y-0 text-[0.975rem] leading-[1.45] text-ink"
			>
				<strong
					class="text-[clamp(2.1rem,1.6rem_+_2.2vw,3rem)] font-extrabold leading-[1.1] tracking-[-0.01em] tabular-nums text-strong"
					><CountUp value={total} format={(value) => n(value)} /></strong
				>
				<span class="min-w-0 flex-[1_1_14rem] text-pretty">
					{hourly
						? m.statsPosted24h()
						: range === 'all'
							? m.statsPostedSince({ date: dayFormat.format(slots[0].at * 1000) })
							: m.statsPostedDays({ days: slots.length })}{#await before then usual}
						{const change = $derived(usual && against(mean, usual.mean))}
						{#if change !== null && usual}<span
								>, <b class="font-bold text-strong"
									>{Math.abs(change) < 0.03
										? m.statsSameAsBefore({ days: slots.length })
										: change > 0
											? m.statsMoreThanBefore({ percent: off(change), days: slots.length })
											: m.statsFewerThanBefore({ percent: off(change), days: slots.length })}</b
								></span
							>{/if}{/await}
				</span>
			</p>

			<div
				class="mt-[0.9rem] grid grid-cols-[minmax(0,1fr)] gap-x-7 gap-y-[1.1rem] lg:grid-cols-[minmax(0,1fr)_17rem]"
			>
				<div class="min-w-0 [container-type:inline-size]">
					<p
						class="flex min-h-12 flex-wrap items-baseline gap-x-4 gap-y-[0.1rem] text-[0.85rem] text-muted @min-[28rem]:min-h-[1.6rem]"
						aria-hidden="true"
					>
						<b class="min-w-[6.5rem] font-bold tabular-nums text-strong">{when(shown.at)}</b>
						<span class="flex-[1_1_auto]"
							><strong class="text-[1.05rem] font-extrabold tabular-nums text-strong"
								>{n(shown.height)}</strong
							>
							{bucket === 'hour' || bucket === 'day' ? m.statsReadPosts() : m.statsReadMean()}</span
						>
						<span
							><i class="mr-[0.4rem] inline-block size-[0.65rem] rounded-[3px] bg-[var(--nm-c1)]"
							></i>{m.statsOwnPosts()}
							<b class="font-bold tabular-nums text-strong">{n(shown.height - shown.passed)}</b
							></span
						>
						<span
							><i class="mr-[0.4rem] inline-block size-[0.65rem] rounded-[3px] bg-[var(--nm-c2)]"
							></i>{m.statsForwards()}
							<b class="font-bold tabular-nums text-strong">{n(shown.passed)}</b></span
						>
					</p>
					<div class="mt-[0.9rem] grid grid-cols-[2.7rem_minmax(0,1fr)]">
						<div class="relative" aria-hidden="true">
							{#each [1, 0.5, 0] as share (share)}
								<span
									class="absolute left-0 -translate-y-1/2 text-[0.72rem] tabular-nums text-muted"
									style:top="{(1 - share) * 100}%">{compact(top * share, locale)}</span
								>
							{/each}
						</div>
						<div
							class={[
								'relative flex h-44 cursor-crosshair touch-pan-y border-b border-line focus-visible:rounded-[0.3rem] focus-visible:outline-2 focus-visible:outline-offset-[6px] focus-visible:outline-accent lg:h-60',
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
							{#each [0, 50] as line (line)}<span
									class="absolute inset-x-0 border-t border-[color-mix(in_srgb,var(--line)_75%,transparent)]"
									style:top="{line}%"
								></span>{/each}
							{#key bucket + slots.length}
								{#each columns as column, i (column.at)}
									<span
										class={[
											'relative flex min-w-0 flex-1 origin-bottom flex-col items-center justify-end gap-0.5 px-px transition-opacity duration-140 ease-[ease] motion-reduce:transition-none motion-safe:animate-[nm-activity-rise_380ms_cubic-bezier(0.2,0.8,0.3,1)_backwards] motion-safe:[animation-delay:var(--turn)] [.dense_&]:gap-px [.dense_&]:px-[0.5px]',
											(marked ? !marked.has(i) : pointed !== null && pointed !== i) &&
												'opacity-[0.32]'
										]}
										style:--turn="{(i / columns.length) * 320}ms"
									>
										<span
											class="w-full max-w-[1.5rem] rounded-t-[4px] bg-[var(--nm-c2)] transition-opacity duration-140 ease-[ease] motion-reduce:transition-none [.dense_&]:rounded-t-[2px]"
											style:height="{(column.passed / top) * 100}%"
										></span>
										<span
											class="w-full max-w-[1.5rem] bg-[var(--nm-c1)] transition-opacity duration-140 ease-[ease] motion-reduce:transition-none [.only-passed_&]:opacity-25"
											style:height="{((column.height - column.passed) / top) * 100}%"
										></span>
									</span>
								{/each}
							{/key}
							<span
								class="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-strong opacity-55"
								style:bottom="{(mean / top) * 100}%"
							></span>
						</div>
						<div class="relative col-start-2 mt-[0.45rem] h-[1.3rem]" aria-hidden="true">
							{#each ticks as tick, i (tick)}
								<span
									class={[
										'absolute text-[0.72rem] tabular-nums whitespace-nowrap text-muted [transform:translateX(-50%)]',
										i % 2 && 'hidden @min-[28rem]:inline',
										i === 0 && 'left-0! [transform:none]!',
										i === ticks.length - 1 &&
											ticks.length > 1 &&
											'right-0 left-auto! [transform:none]!'
									]}
									style:left="{((tick + 0.5) / columns.length) * 100}%"
									>{bucket === 'hour'
										? hourFormat.format(columns[tick].at * 1000)
										: shortFormat.format(columns[tick].at * 1000)}</span
								>
							{/each}
						</div>
					</div>
					<p class="ml-[2.7rem] flex items-center gap-2 text-[0.78rem] tabular-nums text-muted">
						<i
							class="w-[1.2rem] border-t-[1.5px] border-dashed border-strong opacity-60"
							aria-hidden="true"
						></i>{m.statsMean({ count: n(mean) })}
					</p>
				</div>

				{#if facts.length}
					<div
						class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2 lg:grid-cols-[minmax(0,1fr)]"
						role="group"
						aria-label={m.statsFactsLabel()}
					>
						{#each facts as fact (fact.id)}
							{const { icon: Icon, label, value, note } = $derived(FACTS[fact.id])}
							<button
								type="button"
								class={[
									'grid min-w-0 content-start rounded-[0.9rem] border px-[0.8rem] py-[0.65rem] text-left leading-[1.35] text-muted transition-[border-color,background-color,transform] duration-150 ease-[ease] hover:border-accent active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none motion-reduce:active:scale-100',
									picked === fact.id ? 'border-accent bg-accent-soft' : 'border-line'
								]}
								aria-pressed={picked === fact.id}
								onclick={() => (picked = picked === fact.id ? null : fact.id)}
								onpointerenter={(event) => {
									if (event.pointerType === 'mouse') looked = fact.id;
								}}
								onpointerleave={() => (looked = null)}
							>
								<span class="flex gap-[0.4rem] text-[0.8rem]"
									><Icon class="size-4 shrink-0 text-accent" aria-hidden="true" />{label()}</span
								>
								<strong class="text-[1.05rem] font-extrabold tabular-nums text-strong"
									>{value(fact)}</strong
								>
								<span class="text-[0.8rem]">{note(fact)}</span>
							</button>
						{/each}
					</div>
				{/if}
			</div>

			<details class="mt-2 text-[0.85rem]">
				<summary class="inline-flex min-h-11 cursor-pointer items-center font-bold text-accent"
					>{m.nmEngTable()}</summary
				>
				<!-- A region that scrolls has to be reachable by keyboard. -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div
					class="max-h-72 overflow-auto"
					role="region"
					tabindex="0"
					aria-label={COLUMN[bucket]()}
				>
					<table class="w-full border-collapse">
						<thead>
							<tr>
								<th
									scope="col"
									class="sticky top-0 border-0 bg-card px-2 py-[0.35rem] text-left font-semibold tabular-nums text-strong"
									>{m.nmEngPeriodCol()}</th
								>
								<th
									scope="col"
									class="sticky top-0 border-0 bg-card px-2 py-[0.35rem] text-right tabular-nums text-strong"
									>{m.statsPublished()}</th
								>
								<th
									scope="col"
									class="sticky top-0 border-0 bg-card px-2 py-[0.35rem] text-right tabular-nums text-strong"
									>{m.statsOwnPosts()}</th
								>
								<th
									scope="col"
									class="sticky top-0 border-0 bg-card px-2 py-[0.35rem] text-right tabular-nums text-strong"
									>{m.statsForwards()}</th
								>
							</tr>
						</thead>
						<tbody>
							{#each columns.toReversed() as column (column.at)}
								<tr>
									<th
										scope="row"
										class="border-t border-line px-2 py-[0.35rem] text-left font-semibold tabular-nums"
										>{when(column.at)}</th
									>
									<td class="border-t border-line px-2 py-[0.35rem] text-right tabular-nums"
										>{n(column.posts)}</td
									>
									<td class="border-t border-line px-2 py-[0.35rem] text-right tabular-nums"
										>{n(column.posts - column.forwards)}</td
									>
									<td class="border-t border-line px-2 py-[0.35rem] text-right tabular-nums"
										>{n(column.forwards)}</td
									>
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
	@keyframes -global-nm-activity-rise {
		from {
			transform: scaleY(0);
		}
	}
</style>
