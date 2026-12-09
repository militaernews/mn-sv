<script lang="ts">
	/** Monthly post counts across a channel's whole collected history. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import {
		barHeight,
		historyRange,
		historyTotal,
		mediaSegments,
		monthLabel,
		yearTicks
	} from '#lib/newsmix/history.js';
	import type { HistoryMonth } from '#lib/newsmix/types.js';

	interface Props {
		months: HistoryMonth[];
	}

	let { months }: Props = $props();

	const locale = $derived(localeState.value);
	const max = $derived(Math.max(1, ...months.map((row) => row.posts)));
	const total = $derived(historyTotal(months));
	const range = $derived(historyRange(months));
	const label = (month: number) => monthLabel(month, locale);
	let hovered = $state<number | null>(null);
</script>

{#if months.length && range}
	<section class="tg-panel p-4 sm:p-5" aria-labelledby="nm-history">
		<h2 id="nm-history" class="nm-section-title">{m.nmHistoryTitle()}</h2>
		<p class="mt-1 min-h-4 text-xs text-base-content/60">
			{#if hovered != null}
				<span class="nm-history-readout font-semibold text-base-content/80"
					>{label(months[hovered].month)}</span
				>
				· {m.nmPosts()}: {full(months[hovered].posts, locale)}
			{:else}
				{m.nmHistoryText({
					posts: full(total, locale),
					first: label(range.first),
					last: label(range.last)
				})}
			{/if}
		</p>
		<ol
			class="nm-history relative mt-4 flex items-end gap-px overflow-x-auto pb-4"
			onpointerleave={() => (hovered = null)}
		>
			{#each months as row, index (row.month)}
				{@const segments = mediaSegments(row)}
				<li
					class="flex min-w-[3px] flex-1 flex-col-reverse overflow-hidden rounded-t-sm"
					style:height="{barHeight(row.posts, max)}px"
					style:--delay="{Math.min(index, 48) * 10}ms"
					title="{label(row.month)}: {full(row.posts, locale)}"
					onpointerenter={() => (hovered = index)}
				>
					{#each segments as segment (segment.key)}
						<span
							class="w-full"
							style:flex-grow={segment.share}
							style:background="var(--nm-{segment.key === 'text'
								? 'c1'
								: segment.key === 'image'
									? 'c3'
									: 'c2'})"
						></span>
					{/each}
					<span class="sr-only">{label(row.month)}: {full(row.posts, locale)}</span>
				</li>
			{/each}
			{#each yearTicks(months) as tick (tick.year)}
				<span
					aria-hidden="true"
					class="pointer-events-none absolute bottom-0 text-[10px] leading-none text-base-content/40 tabular-nums"
					style:left="{((tick.index + 0.5) / months.length) * 100}%"
					style:transform="translateX({tick.index === 0
						? '0'
						: tick.index >= months.length - 2
							? '-100%'
							: '-50%'})"
				>
					{tick.year}
				</span>
			{/each}
		</ol>
		{#if months.some((row) => row.media)}
			<ul class="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-base-content/50">
				{#each [{ key: 'text', colour: 'var(--nm-c1)' }, { key: 'image', colour: 'var(--nm-c3)' }, { key: 'video', colour: 'var(--nm-c2)' }] as media (media.key)}
					<li class="inline-flex items-center gap-1">
						<span class="size-2 rounded-sm" style:background={media.colour} aria-hidden="true"
						></span>
						{media.key === 'text'
							? m.nmMediaText()
							: media.key === 'image'
								? m.nmMediaImage()
								: m.nmMediaVideo()}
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
