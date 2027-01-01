<script lang="ts">
	/** The head of a column that can be sorted. */
	import IconArrowDown from '~icons/lucide/arrow-down';
	import { m } from '#lib/paraglide/messages.js';
	import { directionOf, turned, type SortDirection } from './order.js';

	let {
		column,
		label,
		first,
		order = $bindable(),
		end = false
	}: {
		column: string;
		label: string;
		/** The direction of the first click. */
		first: SortDirection;
		order: string;
		/** Numbers stand at the right edge of their column. */
		end?: boolean;
	} = $props();

	const direction = $derived(directionOf(order, column, first));
	const state = $derived(
		direction === 'ascending'
			? m.adminSortAscending()
			: direction === 'descending'
				? m.adminSortDescending()
				: m.adminSortable()
	);
</script>

<th scope="col" class="sort-head" aria-sort={direction}>
	<button
		type="button"
		class={[end && 'justify-end']}
		onclick={() => (order = turned(order, column))}
	>
		{label}
		<span class="sr-only">{state}</span>
		<IconArrowDown class="size-3.5 shrink-0" aria-hidden="true" />
	</button>
</th>

<style>
	/* The button brings its own room, so the whole cell can be pressed. */
	.sort-head.sort-head {
		padding: 0;
	}
	button {
		display: flex;
		width: 100%;
		min-height: 2.5rem;
		align-items: center;
		gap: 0.25rem;
		padding: 0.5rem 0.75rem;
		font: inherit;
		letter-spacing: inherit;
		text-transform: inherit;
		transition: color 150ms ease;
	}
	button:hover,
	[aria-sort] button {
		color: var(--strong);
	}
	button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	button :global(svg) {
		opacity: 0;
		transition:
			opacity 150ms ease,
			transform 200ms ease;
	}
	button:hover :global(svg) {
		opacity: 0.5;
	}
	[aria-sort] button :global(svg) {
		opacity: 1;
	}
	[aria-sort='ascending'] button :global(svg) {
		transform: rotate(180deg);
	}
	@media (prefers-reduced-motion: reduce) {
		button :global(svg) {
			transition: none;
		}
	}
</style>
