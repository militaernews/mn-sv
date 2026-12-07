<script lang="ts">
	/** Monthly post counts across a channel's whole collected history. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import type { HistoryMonth } from '#lib/newsmix/types.js';

	interface Props {
		months: HistoryMonth[];
	}

	let { months }: Props = $props();

	const locale = $derived(localeState.value);
	const max = $derived(Math.max(1, ...months.map((row) => row.posts)));
	const total = $derived(months.reduce((sum, row) => sum + row.posts, 0));
	const label = (month: number) =>
		new Date(month * 1000).toLocaleDateString(locale, { month: 'short', year: 'numeric' });
	const first = $derived(months.length ? label(months[0].month) : '');
	const last = $derived(months.length ? label(months[months.length - 1].month) : '');
	const height = (posts: number) => Math.max(4, Math.round((posts / max) * 72));
</script>

{#if months.length}
	<section class="tg-panel p-4 sm:p-5" aria-labelledby="nm-history">
		<h2 id="nm-history" class="nm-section-title">{m.nmHistoryTitle()}</h2>
		<p class="mt-1 text-xs text-base-content/60">
			{m.nmHistoryText({ posts: full(total, locale), first, last })}
		</p>
		<ol class="nm-history mt-4 flex items-end gap-px overflow-x-auto pb-1">
			{#each months as row, index (row.month)}
				<li
					class="min-w-[3px] flex-1 rounded-t-sm"
					style:height="{height(row.posts)}px"
					style:--delay="{Math.min(index, 48) * 10}ms"
					title="{label(row.month)}: {full(row.posts, locale)}"
				>
					<span class="sr-only">{label(row.month)}: {full(row.posts, locale)}</span>
				</li>
			{/each}
		</ol>
	</section>
{/if}

<style>
	.nm-history li {
		transform-origin: bottom;
		background: linear-gradient(to top, var(--nm-c2), var(--nm-c3));
		animation: nm-history-grow 420ms cubic-bezier(0.2, 0.8, 0.2, 1) backwards;
		animation-delay: var(--delay);
		transition: filter 120ms ease-out;
	}
	.nm-history li:hover {
		filter: brightness(1.25);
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
</style>
