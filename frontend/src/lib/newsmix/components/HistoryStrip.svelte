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
	<section class="mn-panel nm-panel" aria-labelledby="nm-history">
		<div class="nm-panel-head">
			<h2 id="nm-history">{m.nmHistoryTitle()}</h2>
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
			<p class="nm-panel-note">{m.nmHistoryEmpty()}</p>
		{:else}
			<p class="readout">
				{#if at === null}
					{m.nmHistoryText({
						posts: full(total, locale),
						first: label(0),
						last: label(months.length - 1)
					})}
				{:else}
					<b>{label(at)}</b>
					<strong>{full(count(months[at]), locale)}</strong>
					{#if at === months.length - 1 && running}<span>{m.nmHistoryRunning()}</span>{/if}
				{/if}
			</p>
			{#if kinds.length > 1}
				<div class="kinds" role="group" aria-label={m.nmHistoryKinds()}>
					{#each kinds as id (id)}
						<button
							type="button"
							aria-pressed={kind === id}
							class={[kind && kind !== id && 'is-off']}
							onclick={() => (picked = kind === id ? null : id)}
						>
							<i style:background={MEDIA_COLOUR[id]} aria-hidden="true"></i>
							{KINDS[id]()}
							<b>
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
				<div class="frame">
					<div class="scale" aria-hidden="true">
						{#each [1, 0.5, 0] as share (share)}
							<span style:top="{(1 - share) * 100}%">{compact(top * share, locale)}</span>
						{/each}
					</div>
					<div
						class="plot"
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
							<hr style:top="{(1 - share) * 100}%" />
						{/each}
						{#each months as row, i (row.month)}
							<span
								class={[
									'column',
									at !== null && at !== i && 'is-dim',
									running && i === months.length - 1 && 'is-running'
								]}
								style:--i={Math.min(i, 60)}
							>
								{#each parts(row) as part (part.colour)}
									{#if part.posts > 0}
										<i style:height="{(part.posts / top) * 100}%" style:background={part.colour}
										></i>
									{/if}
								{/each}
							</span>
						{/each}
						{#if over.length > 2}
							<hr class="mean" style:top="{(1 - mean / top) * 100}%" />
						{/if}
					</div>
					<div class="when" aria-hidden="true">
						{#each ticks as tick (tick.key)}
							<span
								style:left="{middle(tick.index)}%"
								style:transform="translateX(-{tick.index === 0 ? 0 : middle(tick.index)}%)"
								>{tick.label}</span
							>
						{/each}
					</div>
				</div>
			{/key}
			<p class="sums">
				{#if over.length > 2}
					<span>
						<i aria-hidden="true"></i>
						{MEANS[bucket]({
							count: full(mean < 10 ? Math.round(mean * 10) / 10 : Math.round(mean), locale)
						})}
					</span>
				{/if}
				<button type="button" onclick={() => (pointed = busiest)}>
					{m.nmHistoryBusiest({
						when: label(busiest),
						count: full(count(months[busiest]), locale)
					})}
				</button>
			</p>
			<details>
				<summary>{m.nmEngTable()}</summary>
				<!-- A region that scrolls has to be reachable by keyboard. -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div class="sheet" role="region" tabindex="0" aria-labelledby="{uid}-caption">
					<table>
						<caption id="{uid}-caption" class="sr-only">{m.nmHistoryTitle()}</caption>
						<thead>
							<tr>
								<th scope="col">{m.nmEngPeriodCol()}</th>
								<th scope="col">{m.nmPosts()}</th>
								{#each kinds as id (id)}<th scope="col">{KINDS[id]()}</th>{/each}
							</tr>
						</thead>
						<tbody>
							{#each months.toReversed() as row (row.month)}
								<tr>
									<th scope="row">{bucketLabel(row.month, bucket, locale)}</th>
									<td>{full(row.posts, locale)}</td>
									{#each kinds as id (id)}<td>{full(row.media?.[id] ?? 0, locale)}</td>{/each}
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
	.readout {
		display: flex;
		min-height: 1.9rem;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.7rem;
		margin-top: 0.4rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.readout b,
	.readout strong {
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.readout strong {
		font-size: 1.2rem;
	}
	.kinds {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-top: 0.4rem;
	}
	.kinds button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 0.8rem;
		font-size: 0.85rem;
		transition:
			border-color 150ms ease,
			opacity 150ms ease;
	}
	.kinds button:hover {
		border-color: var(--accent);
	}
	.kinds button[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.kinds .is-off {
		opacity: 0.6;
	}
	.kinds i {
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 0.2rem;
	}
	.kinds b {
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.frame {
		display: grid;
		grid-template-columns: 2.6rem minmax(0, 1fr);
		margin-top: 1rem;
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
		height: 10rem;
		cursor: crosshair;
		align-items: stretch;
		touch-action: pan-y;
	}
	.plot:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 6px;
		border-radius: 0.3rem;
	}
	hr {
		position: absolute;
		inset-inline: 0;
		height: 0;
		margin: 0;
		border: 0;
		border-top: 1px solid var(--line);
	}
	.mean {
		border-top: 2px dashed var(--muted);
		opacity: 0.75;
		pointer-events: none;
	}
	.column {
		position: relative;
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column-reverse;
		gap: 1px;
		padding-inline: clamp(0px, 12%, 3px);
		transform-origin: bottom;
		transition: opacity 120ms ease;
	}
	.column i {
		display: block;
		min-height: 1px;
		flex: none;
	}
	.column i:last-child {
		border-radius: 3px 3px 0 0;
	}
	.is-dim {
		opacity: 0.4;
	}
	/* Still counting. */
	.is-running {
		mask-image: repeating-linear-gradient(-45deg, #000 0 3px, rgb(0 0 0 / 0.45) 3px 6px);
	}
	.when {
		position: relative;
		grid-column: 2;
		height: 1.3rem;
		margin-top: 0.4rem;
	}
	.when span {
		position: absolute;
		font-size: 0.72rem;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		color: var(--muted);
	}
	.sums {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 1.25rem;
		margin-top: 0.3rem;
		font-size: 0.85rem;
	}
	.sums span {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
	}
	.sums i {
		width: 1.1rem;
		border-top: 2px dashed var(--muted);
	}
	.sums button {
		min-height: 2.75rem;
		text-align: left;
		text-decoration: underline;
		text-decoration-color: var(--line);
		text-underline-offset: 0.25em;
	}
	.sums button:hover {
		text-decoration-color: currentColor;
	}
	details {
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
	@media (width >= 48rem) {
		.plot {
			height: 13rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.column {
			animation: grow 420ms calc(var(--i) * 9ms) cubic-bezier(0.2, 0.8, 0.2, 1) backwards;
		}
		.column i {
			transition: height 260ms ease;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.column,
		.kinds button {
			transition: none;
		}
	}
	@keyframes grow {
		from {
			opacity: 0;
			transform: scaleY(0);
		}
	}
</style>
