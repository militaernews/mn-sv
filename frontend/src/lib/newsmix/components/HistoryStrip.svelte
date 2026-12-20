<script lang="ts">
	/** Post counts across a channel's collected history, in a chosen window. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import RangePicker from '#lib/RangePicker.svelte';
	import {
		barHeight,
		bucketLabel,
		bucketTicks,
		fillBuckets,
		HISTORY_BUCKET,
		HISTORY_RANGES,
		historyRange,
		historyTotal,
		MEDIA_COLOUR,
		mediaSegments
	} from '#lib/newsmix/history.js';
	import type { HistoryMonth } from '#lib/newsmix/types.js';
	import type { HistoryRange, MediaKind } from '#lib/newsmix/history.js';

	interface Props {
		months: HistoryMonth[];
		/** The window the rows cover; all time counts months. */
		range?: HistoryRange;
		/** Shows the window toggle when given. */
		onrange?: (range: HistoryRange) => void;
	}

	let { months: rows, range: span = 'all', onrange }: Props = $props();

	const locale = $derived(localeState.value);
	const bucket = $derived(HISTORY_BUCKET[span]);
	const months = $derived(fillBuckets(rows, span, Date.now() / 1000));
	const max = $derived(Math.max(1, ...months.map((row) => row.posts)));
	const total = $derived(historyTotal(months));
	const range = $derived(historyRange(months));
	const label = (start: number) => bucketLabel(start, bucket, locale);
	/** Axis ticks, minus those crowding their neighbour; a cramped first one gives way. */
	const ticks = $derived.by(() => {
		const all = bucketTicks(months, bucket, locale);
		const gap = months.length / 8;
		const kept = all.filter((tick, i) => i === 0 || tick.index - all[i - 1].index >= gap);
		if (all.length > 1 && all[1].index < gap && !kept.includes(all[1])) kept.splice(0, 1, all[1]);
		return kept;
	});
	let hovered = $state<number | null>(null);
	const MEDIA_KINDS: MediaKind[] = ['text', 'image', 'video', 'gif'];
	const MEDIA_LABEL = {
		text: m.nmMediaText,
		image: m.nmMediaImage,
		video: m.nmMediaVideo,
		gif: m.nmMediaGif
	} as const;
	// A clicked bar stays open, so its figures can be read without holding the pointer.
	let pinned = $state<number | null>(null);
	const shown = $derived(hovered ?? pinned);
	// A new window has other bars: drop the selection.
	$effect.pre(() => {
		void span;
		hovered = null;
		pinned = null;
	});
</script>

{#if months.length || onrange}
	<section class="tg-panel p-4 sm:p-5" aria-labelledby="nm-history">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 id="nm-history" class="nm-section-title">{m.nmHistoryTitle()}</h2>
			{#if onrange}
				<RangePicker
					value={span}
					options={[...HISTORY_RANGES]}
					onchange={(value) => onrange(value as HistoryRange)}
				/>
			{/if}
		</div>
		<p class="mt-1 min-h-4 text-xs text-base-content/60">
			{#if !range || total === 0}
				{m.nmHistoryEmpty()}
			{:else if shown != null}
				<span class="nm-history-readout font-semibold text-base-content/80"
					>{label(months[shown].month)}</span
				>
				· {m.nmPosts()}: {full(months[shown].posts, locale)}
			{:else}
				{m.nmHistoryText({
					posts: full(total, locale),
					first: label(range!.first),
					last: label(range!.last)
				})}
			{/if}
		</p>
		<div class="relative" class:hidden={total === 0}>
			<ol
				class="nm-history relative mt-4 flex items-end gap-px overflow-x-auto overflow-y-hidden pb-4"
				onpointerleave={() => (hovered = null)}
			>
				{#each months as row, index (row.month)}
					{const segments = $derived(mediaSegments(row))}
					<li
						class="flex min-w-[3px] flex-1 flex-col-reverse"
						style:height="{barHeight(row.posts, max)}px"
						style:--delay="{Math.min(index, 48) * 10}ms"
					>
						<button
							type="button"
							class="flex h-full w-full flex-col-reverse overflow-hidden rounded-t-sm {pinned ===
							index
								? 'ring-1 ring-[var(--nm-c3)]'
								: ''}"
							title="{label(row.month)}: {full(row.posts, locale)}"
							aria-pressed={pinned === index}
							onpointerenter={() => (hovered = index)}
							onclick={() => (pinned = pinned === index ? null : index)}
							onfocus={() => (hovered = index)}
							onblur={() => (hovered = null)}
						>
							{#each segments as segment (segment.key)}
								<span
									class="w-full"
									style:flex-grow={segment.share}
									style:background={MEDIA_COLOUR[segment.key]}
								></span>
							{/each}
							<span class="sr-only">{label(row.month)}: {full(row.posts, locale)}</span>
						</button>
					</li>
				{/each}
				{#each ticks as tick (tick.key)}
					<span
						aria-hidden="true"
						class="pointer-events-none absolute bottom-0 text-[10px] leading-none whitespace-nowrap text-base-content/40 tabular-nums"
						style:left="{((tick.index + 0.5) / months.length) * 100}%"
						style:transform="translateX({tick.index === 0
							? '0'
							: tick.index >= months.length - 2
								? '-100%'
								: '-50%'})"
					>
						{tick.label}
					</span>
				{/each}
			</ol>
			{#if shown != null}
				{const row = $derived(months[shown])}
				{const segments = $derived(mediaSegments(row))}
				<div
					class="pointer-events-none absolute top-0 z-10 rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 py-1.5 text-xs shadow-lg"
					style:left="{((shown + 0.5) / months.length) * 100}%"
					style:transform="translateX(-{((shown + 0.5) / months.length) * 100}%)"
				>
					<p class="font-semibold text-[var(--strong)]">{label(row.month)}</p>
					{#if segments.length}
						{#each segments as segment (segment.key)}
							<p class="mt-0.5 flex items-center gap-1.5 text-[var(--muted)]">
								<span
									class="size-2 rounded-sm"
									style:background={MEDIA_COLOUR[segment.key]}
									aria-hidden="true"
								></span>
								{MEDIA_LABEL[segment.key]()}
								{Math.round(segment.share * row.posts)}
							</p>
						{/each}
					{:else}
						<p class="mt-0.5 flex items-center gap-1.5 text-[var(--muted)]">
							<span class="size-2 rounded-sm" style:background="var(--nm-c2)" aria-hidden="true"
							></span>
							{m.nmPosts()}
							{full(row.posts, locale)}
						</p>
					{/if}
				</div>
			{/if}
		</div>
		{#if total > 0 && months.some((row) => row.media)}
			<ul class="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-base-content/50">
				{#each MEDIA_KINDS as key (key)}
					<li class="inline-flex items-center gap-1">
						<span class="size-2 rounded-sm" style:background={MEDIA_COLOUR[key]} aria-hidden="true"
						></span>
						{MEDIA_LABEL[key]()}
					</li>
				{/each}
			</ul>
		{/if}
	</section>
{/if}

<style>
	.nm-history li {
		transform-origin: bottom;
		background: linear-gradient(to top, var(--nm-c2), var(--nm-c3));
		animation: nm-history-grow 420ms cubic-bezier(0.2, 0.8, 0.2, 1) backwards;
		animation-delay: var(--delay);
		transition:
			filter 120ms ease-out,
			transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.nm-history li:hover {
		filter: brightness(1.25);
		transform: scaleY(1.08);
	}
	.nm-history-readout {
		animation: nm-history-fade 140ms ease-out;
	}
	@keyframes nm-history-fade {
		from {
			opacity: 0;
		}
	}
	@keyframes nm-history-grow {
		from {
			transform: scaleY(0);
			opacity: 0;
		}
		to {
			transform: scaleY(1);
			opacity: 1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.nm-history li {
			animation: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.nm-history li,
		.nm-history-readout {
			animation: none;
			transition: none;
		}
		.nm-history li:hover {
			transform: none;
		}
	}
</style>
