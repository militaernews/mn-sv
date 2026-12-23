<script lang="ts">
	/** A whole list of channels to search and sort in the browser, for groups small enough to
	 *  arrive at once: one language, or the favourites. */
	import type { Snippet } from 'svelte';
	import FilterChips from '#lib/FilterChips.svelte';
	import SearchField from '#lib/SearchField.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { inGroup } from '#lib/newsmix/groups.js';
	import { fold } from '#lib/newsmix/query.js';
	import { regionName } from '#lib/newsmix/regions.js';
	import { sortChannels, type ChannelSort } from '#lib/newsmix/sortChannels.js';
	import type { ChannelSummary } from '#lib/newsmix/types.js';
	import ChannelRows from './ChannelRows.svelte';
	import PairSwitch from './PairSwitch.svelte';

	interface Props {
		channels: readonly ChannelSummary[];
		region?: string;
		kind?: string;
		search?: string;
		sort?: ChannelSort;
		/** What to offer when nothing is left. */
		none?: Snippet;
	}
	let {
		channels,
		region = '',
		kind = '',
		search = $bindable(''),
		sort = $bindable('subscribers'),
		none
	}: Props = $props();

	const locale = $derived(localeState.value);
	/** Below this everything is in view anyway. */
	const searchable = $derived(channels.length > 8 || search !== '');
	const sorts = $derived<{ id: ChannelSort; label: string }[]>([
		{ id: 'subscribers', label: m.nmSortSubscribers() },
		{ id: 'cited', label: m.nmSortCited() },
		{ id: 'active', label: m.nmSortActive() },
		{ id: 'posts', label: m.nmSortPosts() },
		{ id: 'name', label: m.nmSortName() }
	]);

	const terms = $derived(fold(search).split(/\s+/).filter(Boolean));
	const shown = $derived(
		sortChannels(
			channels.filter((channel) => {
				if (!inGroup(channel, region, kind)) return false;
				const countries = channel.regions.map((value) => regionName(value, locale));
				const text = fold([channel.name, channel.username ?? '', ...countries].join(' '));
				return terms.every((term) => text.includes(term));
			}),
			sort
		)
	);
	const narrowed = $derived(shown.length !== channels.length);

	let rows = $state<ReturnType<typeof ChannelRows>>();
</script>

<div class="bar">
	{#if searchable}
		<SearchField
			bind:value={search}
			label={m.nmSearchLabel()}
			found={search.trim() ? full(shown.length, locale) : undefined}
			onkeydown={(event) => {
				if (event.key !== 'ArrowDown') return;
				event.preventDefault();
				rows?.step(1);
			}}
		/>
	{/if}
	<div class="order">
		<div class="chips">
			<FilterChips small options={sorts} bind:value={sort} label={m.nmSortLabel()} />
		</div>
		<PairSwitch />
	</div>
	<p aria-live="polite" class={[!narrowed && 'sr-only']}>
		{m.nmResults({ count: full(shown.length, locale) })}
	</p>
</div>

{#if shown.length}
	<ChannelRows bind:this={rows} channels={shown} {sort} marked={search} keys />
{:else}
	<div class="none">
		<p>{search.trim() ? m.nmEmptySearch({ query: search.trim() }) : m.nmEmptyFilter()}</p>
		{@render none?.()}
	</div>
{/if}

<style>
	.bar {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
		margin-block: 1rem 0.75rem;
	}
	.bar p {
		font-size: 0.875rem;
		color: var(--muted);
	}
	.order {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.75rem;
	}
	.chips {
		min-width: 0;
	}
	.none {
		display: grid;
		justify-items: center;
		gap: 0.9rem;
		border: 1px dashed var(--line);
		border-radius: 1rem;
		padding: 2rem 1.25rem;
		text-align: center;
		font-size: 0.9rem;
		overflow-wrap: anywhere;
		color: var(--muted);
	}
</style>
