<script lang="ts">
	/** Collected posts over time as columns, split by what they carried. One kind can be looked
	 *  at alone, and the columns are read with the pointer or the arrow keys. */
	import FilterChips from '#lib/FilterChips.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { niceMax } from '#lib/newsmix/engagement.js';
	import { compact, full } from '#lib/newsmix/format.js';
	import {
		bucketEnd,
		bucketLabel,
		bucketTicks,
		fillBuckets,
		HISTORY_BUCKET,
		HISTORY_RANGES,
		MEDIA_COLOUR,
		MEDIA_KINDS,
		type HistoryBucket,
		type HistoryRange,
		type MediaKind
	} from '#lib/newsmix/history.js';
	import type { HistoryMonth } from '#lib/newsmix/types.js';

	interface Props {
		months: HistoryMonth[];
		/** The window the rows cover; all time counts months. */
		range?: HistoryRange;
		/** Shows the choice of windows when given. */
		onrange?: (range: HistoryRange) => void;
	}
	let { months: rows, range = 'all', onrange }: Props = $props();

	const locale = $derived(localeState.value);
	const uid = $props.id();
	const bucket = $derived(HISTORY_BUCKET[range]);
	const now = Date.now() / 1000;
	const months = $derived(fillBuckets(rows, range, now));
	const label = $derived((at: number) => bucketLabel(months[at].month, bucket, locale));

	const KINDS: Record<MediaKind, () => string> = {
		text: m.nmMediaText,
		image: m.nmMediaImage,
		video: m.nmMediaVideo,
		gif: m.nmMediaGif
	};
	const kinds = $derived(MEDIA_KINDS.filter((id) => months.some((row) => row.media?.[id])));
	/** One kind alone, or null for all of them on top of each other. */
	let picked = $state<MediaKind | null>(null);
	const kind = $derived(picked && kinds.includes(picked) ? picked : null);
	const count = $derived((row: HistoryMonth) => (kind ? (row.media?.[kind] ?? 0) : row.posts));

	/** The parts of a column from the ground up. Rows without a split are one plain part. */
	const parts = $derived((row: HistoryMonth): { colour: string; posts: number }[] => {
		if (kind) return [{ colour: MEDIA_COLOUR[kind], posts: count(row) }];
		const known = row.media ? MEDIA_KINDS.map((id) => ({ id, posts: row.media?.[id] ?? 0 })) : [];
		const sum = known.reduce((all, part) => all + part.posts, 0);
		if (!sum) return [{ colour: 'var(--nm-other)', posts: row.posts }];
		return known
			.filter((part) => part.posts > 0)
			.map((part) => ({
				colour: MEDIA_COLOUR[part.id],
				posts: (part.posts / sum) * row.posts
			}));
	});

	const total = $derived(months.reduce((sum, row) => sum + count(row), 0));
	const top = $derived(niceMax(Math.max(1, ...months.map(count))));
	const running = $derived(
		months.length > 0 && bucketEnd(months[months.length - 1].month, bucket) > now
	);
	/** The running hour, day or month is not over: it would pull the average down. */
	const over = $derived(running ? months.slice(0, -1) : months);
	const mean = $derived(
		over.length ? over.reduce((sum, row) => sum + count(row), 0) / over.length : 0
	);
	const busiest = $derived(
		months.reduce((best, row, i) => (count(row) > count(months[best]) ? i : best), 0)
	);
	const MEANS: Record<HistoryBucket, (inputs: { count: string }) => string> = {
		hour: m.nmHistoryHourly,
		day: m.nmHistoryDaily,
		week: m.nmHistoryWeekly,
		month: m.nmHistoryMonthly
	};

	/** Ticks below the plot, without the ones that would touch their neighbour. */
	const ticks = $derived.by(() => {
		const all = bucketTicks(months, bucket, locale);
		const room = months.length / 6;
		return all.filter((tick, i) => {
			const next = all[i + 1]?.index ?? months.length + room;
			return next - tick.index >= room || i === all.length - 1;
		});
	});

	let pointed = $state<number | null>(null);
	$effect.pre(() => {
		void months;
		pointed = null;
	});
	const at = $derived(pointed === null ? null : Math.min(pointed, months.length - 1));
	const middle = (i: number) => ((i + 0.5) / months.length) * 100;

	function point(event: PointerEvent) {
		const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
		const share = Math.min(0.9999, Math.max(0, (event.clientX - box.left) / box.width));
		pointed = Math.floor(share * months.length);
	}
	function onkeydown(event: KeyboardEvent) {
		const from = at ?? months.length;
		const steps: Record<string, number> = {
			ArrowLeft: from - 1,
			ArrowRight: from + 1,
			PageUp: from - 6,
			PageDown: from + 6,
			Home: 0,
			End: months.length - 1
		};
		if (event.key === 'Escape') pointed = null;
		if (!(event.key in steps)) return;
		event.preventDefault();
		pointed = Math.min(months.length - 1, Math.max(0, steps[event.key]));
	}
</script>

{#if months.length || onrange}
	<section
		class="min-w-0 rounded-card border border-line bg-card px-4 py-[1.1rem] md:px-6 md:py-[1.35rem]"
		aria-labelledby="nm-history"
	>
		<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-[0.6rem]">
			<h2 id="nm-history" class="text-[1.05rem] font-extrabold text-strong">
				{m.nmHistoryTitle()}
			</h2>
			{#if onrange}
				<FilterChips
					label={m.rangeLabel()}
					options={HISTORY_RANGES.map((id) => ({ id, label: id === 'all' ? m.rangeAll() : id }))}
					value={range}
					small
					onpick={onrange}
				/>
			{/if}
		</div>
		{#if !months.length || months.every((row) => row.posts === 0)}
			<p class="mt-[0.2rem] max-w-[65ch] text-sm text-muted">{m.nmHistoryEmpty()}</p>
		{:else}
			<p
				class="mt-[0.4rem] flex min-h-[1.9rem] flex-wrap items-baseline gap-x-[0.7rem] text-[0.875rem] text-muted"
			>
				{#if at === null}
					{m.nmHistoryText({
						posts: full(total, locale),
						first: label(0),
						last: label(months.length - 1)
					})}
				{:else}
					<b class="tabular-nums text-strong">{label(at)}</b>
					<strong class="text-[1.2rem] tabular-nums text-strong"
						>{full(count(months[at]), locale)}</strong
					>
					{#if at === months.length - 1 && running}<span>{m.nmHistoryRunning()}</span>{/if}
				{/if}
			</p>
			{#if kinds.length > 1}
				<div
					class="mt-[0.4rem] flex flex-wrap gap-[0.4rem]"
					role="group"
					aria-label={m.nmHistoryKinds()}
				>
					{#each kinds as id (id)}
						<button
							type="button"
							aria-pressed={kind === id}
							class={[
								'inline-flex min-h-[2.75rem] items-center gap-[0.45rem] rounded-full border border-line px-[0.8rem] text-[0.85rem] transition-[border-color,opacity] duration-150 ease-[ease] hover:border-accent aria-pressed:border-accent aria-pressed:bg-accent-soft motion-reduce:transition-none',
								kind && kind !== id && 'opacity-60'
							]}
							onclick={() => (picked = kind === id ? null : id)}
						>
							<i
								class="h-[0.7rem] w-[0.7rem] rounded-[0.2rem]"
								style:background={MEDIA_COLOUR[id]}
								aria-hidden="true"
							></i>
							{KINDS[id]()}
							<b class="tabular-nums text-strong">
								{full(
									at === null
										? months.reduce((sum, row) => sum + (row.media?.[id] ?? 0), 0)
										: (months[at].media?.[id] ?? 0),
									locale
								)}
							</b>
						</button>
					{/each}
				</div>
			{/if}
			{#key `${range}-${months.length}`}
				<div class="mt-4 grid grid-cols-[2.6rem_minmax(0,1fr)]">
					<div class="relative" aria-hidden="true">
						{#each [1, 0.5, 0] as share (share)}
							<span
								class="absolute left-0 -translate-y-1/2 text-[0.72rem] tabular-nums text-muted"
								style:top="{(1 - share) * 100}%">{compact(top * share, locale)}</span
							>
						{/each}
					</div>
					<div
						class="relative flex h-40 cursor-crosshair items-stretch touch-pan-y focus-visible:rounded-[0.3rem] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[6px] md:h-52"
						role="slider"
						tabindex="0"
						aria-label={m.nmHistoryTitle()}
						aria-valuemin={0}
						aria-valuemax={months.length - 1}
						aria-valuenow={at ?? months.length - 1}
						aria-valuetext="{label(at ?? months.length - 1)}: {full(
							count(months[at ?? months.length - 1]),
							locale
						)}"
						onpointermove={point}
						onpointerdown={point}
						onpointerleave={(event) => event.pointerType === 'mouse' && (pointed = null)}
						onblur={() => (pointed = null)}
						{onkeydown}
					>
						{#each [1, 0.5, 0] as share (share)}
							<hr
								class="absolute inset-x-0 m-0 h-0 border-x-0 border-b-0 border-t border-solid border-line"
								style:top="{(1 - share) * 100}%"
							/>
						{/each}
						{#each months as row, i (row.month)}
							<span
								class={[
									'relative flex min-w-0 flex-1 flex-col-reverse gap-px px-[clamp(0px,12%,3px)] origin-bottom transition-opacity duration-[120ms] ease-[ease] motion-safe:animate-[nm-history-grow_420ms_calc(var(--i)*9ms)_cubic-bezier(0.2,0.8,0.2,1)_backwards] motion-reduce:transition-none',
									at !== null && at !== i && 'opacity-40',
									running &&
										i === months.length - 1 &&
										'[mask-image:repeating-linear-gradient(-45deg,#000_0_3px,rgb(0_0_0_/_0.45)_3px_6px)]'
								]}
								style:--i={Math.min(i, 60)}
							>
								{#each parts(row) as part (part.colour)}
									{#if part.posts > 0}
										<i
											class="block min-h-[1px] flex-none last:rounded-t-[3px] motion-safe:transition-[height] motion-safe:duration-[260ms] motion-safe:ease-[ease]"
											style:height="{(part.posts / top) * 100}%"
											style:background={part.colour}
										></i>
									{/if}
								{/each}
							</span>
						{/each}
						{#if over.length > 2}
							<hr
								class="absolute inset-x-0 m-0 h-0 border-x-0 border-b-0 border-t-2 border-dashed border-muted opacity-75 pointer-events-none"
								style:top="{(1 - mean / top) * 100}%"
							/>
						{/if}
					</div>
					<div class="relative col-start-2 mt-[0.4rem] h-[1.3rem]" aria-hidden="true">
						{#each ticks as tick (tick.key)}
							<span
								class="absolute text-[0.72rem] tabular-nums whitespace-nowrap text-muted"
								style:left="{middle(tick.index)}%"
								style:transform="translateX(-{tick.index === 0 ? 0 : middle(tick.index)}%)"
								>{tick.label}</span
							>
						{/each}
					</div>
				</div>
			{/key}
			<p class="mt-[0.3rem] flex flex-wrap items-center gap-x-5 text-[0.85rem]">
				{#if over.length > 2}
					<span class="inline-flex items-center gap-[0.45rem]">
						<i class="w-[1.1rem] border-t-2 border-dashed border-muted" aria-hidden="true"></i>
						{MEANS[bucket]({
							count: full(mean < 10 ? Math.round(mean * 10) / 10 : Math.round(mean), locale)
						})}
					</span>
				{/if}
				<button
					type="button"
					class="min-h-[2.75rem] text-left underline decoration-line underline-offset-[0.25em] hover:decoration-current"
					onclick={() => (pointed = busiest)}
				>
					{m.nmHistoryBusiest({
						when: label(busiest),
						count: full(count(months[busiest]), locale)
					})}
				</button>
			</p>
			<details class="text-[0.85rem]">
				<summary
					class="inline-flex min-h-[2.75rem] cursor-pointer items-center font-bold text-accent"
					>{m.nmEngTable()}</summary
				>
				<!-- A region that scrolls has to be reachable by keyboard. -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div
					class="max-h-72 overflow-auto"
					role="region"
					tabindex="0"
					aria-labelledby="{uid}-caption"
				>
					<table class="w-full border-collapse">
						<caption id="{uid}-caption" class="sr-only">{m.nmHistoryTitle()}</caption>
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
									>{m.nmPosts()}</th
								>
								{#each kinds as id (id)}<th
										scope="col"
										class="sticky top-0 border-0 bg-card px-2 py-[0.35rem] text-right tabular-nums text-strong"
										>{KINDS[id]()}</th
									>{/each}
							</tr>
						</thead>
						<tbody>
							{#each months.toReversed() as row (row.month)}
								<tr>
									<th
										scope="row"
										class="border-t border-line px-2 py-[0.35rem] text-left font-semibold tabular-nums"
										>{bucketLabel(row.month, bucket, locale)}</th
									>
									<td class="border-t border-line px-2 py-[0.35rem] text-right tabular-nums"
										>{full(row.posts, locale)}</td
									>
									{#each kinds as id (id)}<td
											class="border-t border-line px-2 py-[0.35rem] text-right tabular-nums"
											>{full(row.media?.[id] ?? 0, locale)}</td
										>{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</details>
		{/if}
	</section>
{/if}

<style>
	@keyframes -global-nm-history-grow {
		from {
			opacity: 0;
			transform: scaleY(0);
		}
	}
</style>
