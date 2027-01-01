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

<th
	scope="col"
	class="whitespace-nowrap bg-page-2 p-0 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
	aria-sort={direction}
>
	<button
		type="button"
		class={[
			'group flex min-h-10 w-full items-center gap-1 px-3 py-2 text-[0.7rem] font-bold tracking-[0.06em] uppercase transition-colors duration-150 ease-[ease] hover:text-strong focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent',
			direction ? 'text-strong' : 'text-muted',
			end && 'justify-end'
		]}
		onclick={() => (order = turned(order, column))}
	>
		{label}
		<span class="sr-only">{state}</span>
		<IconArrowDown
			class={[
				'size-3.5 shrink-0 transition-[opacity,transform] duration-150 ease-[ease] motion-reduce:transition-none',
				direction
					? ['opacity-100', direction === 'ascending' && 'rotate-180']
					: 'opacity-0 group-hover:opacity-50'
			]}
			aria-hidden="true"
		/>
	</button>
</th>
