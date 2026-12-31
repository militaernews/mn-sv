<script lang="ts">
	/** The toolbar above a list in the admin console: the search field, the filter choices, a
	 *  way to sort where the heads of a table have too little room, and the empty state. */
	import type { Snippet } from 'svelte';
	import SearchField from '#lib/SearchField.svelte';
	import { m } from '#lib/paraglide/messages.js';

	interface SortOption {
		id: string;
		label: () => string;
	}

	let {
		query = $bindable(''),
		onsubmit,
		name = 'q',
		maxlength,
		label,
		found,
		orders,
		order = $bindable(''),
		hideSortOnWide = false,
		inline = false,
		waiting,
		empty,
		noMatch,
		reset,
		blocked = false,
		blockedView,
		filters,
		beforeSort,
		status,
		notice,
		children
	}: {
		query: string;
		onsubmit: (event: SubmitEvent) => void;
		name?: string;
		maxlength?: number;
		/** What the field searches, for screen readers and as placeholder. */
		label: string;
		/** The result in words, shown while something is typed. */
		found?: string;
		orders: readonly SortOption[];
		order: string;
		/** The heads of the table can sort as well, so the choice hides where there is room. */
		hideSortOnWide?: boolean;
		/** Puts the filters and the sort choice on one line instead of the sort with the status. */
		inline?: boolean;
		waiting: boolean;
		empty: boolean;
		noMatch: string;
		reset: () => void;
		/** Shows another block under the search field instead of the toolbar. */
		blocked?: boolean;
		blockedView?: Snippet;
		filters?: Snippet;
		beforeSort?: Snippet;
		status?: Snippet;
		notice?: Snippet;
		children?: Snippet;
	} = $props();
</script>

<!-- Without scripts the form asks the server for the search. -->
<form method="GET" role="search" {onsubmit}>
	<SearchField bind:value={query} {name} {maxlength} {label} {found} />
</form>

{#if blocked}
	{@render blockedView?.()}
{:else}
	{#if inline}
		<div class="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
			<div class="min-w-0">{@render filters?.()}</div>
			{@render sort()}
		</div>
	{:else}
		<div class="mt-3 grid gap-2">{@render filters?.()}</div>
		{@render beforeSort?.()}
		<div class="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
			{@render status?.()}
			{@render sort()}
		</div>
	{/if}
	{@render notice?.()}
	{#if empty}
		<div class="admin-empty mt-3" role="status">
			<p>{waiting ? m.adminUsersAsking() : noMatch}</p>
			{#if !waiting}
				<button type="button" class="admin-button-quiet mt-3" onclick={reset}>
					{m.nmFilterReset()}
				</button>
			{/if}
		</div>
	{:else}
		{@render children?.()}
	{/if}
{/if}

{#snippet sort()}
	<label class={['order', hideSortOnWide && 'is-hidden-wide']}>
		<span>{m.nmSortLabel()}</span>
		<select class="admin-input" bind:value={order}>
			{#each orders as { id, label } (id)}<option value={id}>{label()}</option>{/each}
			<!-- The heads of the columns can also turn an order round. -->
			{#if order.startsWith('-')}
				{const turned = $derived(orders.find(({ id }) => `-${id}` === order))}
				<option value={order}>{turned?.label()} ↑</option>
			{/if}
		</select>
	</label>
{/snippet}

<style>
	.order {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		max-width: 100%;
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--muted);
	}
	.order select {
		width: auto;
		min-width: 0;
		font-size: 1rem;
		text-overflow: ellipsis;
	}
	.order span {
		white-space: nowrap;
	}
	/* Next to the heads of the columns a second way to sort would be too much. */
	@media (width >= 64rem) {
		.order.is-hidden-wide {
			display: none;
		}
	}
</style>
