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
<form method="GET" role="search" class="peer" {onsubmit}>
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
		<div class="mt-3 rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted" role="status">
			<p>{waiting ? m.adminUsersAsking() : noMatch}</p>
			{#if !waiting}
				<button
					type="button"
					class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 mt-3"
					onclick={reset}
				>
					{m.nmFilterReset()}
				</button>
			{/if}
		</div>
	{:else}
		{@render children?.()}
	{/if}
{/if}

{#snippet sort()}
	<label
		class={[
			'flex max-w-full items-center gap-2 text-[0.8125rem] font-semibold text-muted',
			hideSortOnWide && 'lg:hidden'
		]}
	>
		<span class="whitespace-nowrap">{m.nmSortLabel()}</span>
		<select
			class="min-h-11 w-auto min-w-0 rounded-xl border border-line bg-page-2 px-3 py-2 text-base text-ellipsis text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
			bind:value={order}
		>
			{#each orders as { id, label } (id)}<option value={id}>{label()}</option>{/each}
			<!-- The heads of the columns can also turn an order round. -->
			{#if order.startsWith('-')}
				{const turned = $derived(orders.find(({ id }) => `-${id}` === order))}
				<option value={order}>{turned?.label()} ↑</option>
			{/if}
		</select>
	</label>
{/snippet}
