<script lang="ts">
	/** All channels of the network as a table: the same figures as on the map, to be sorted. On a
	 *  narrow screen it shows the names and the one figure it is sorted by. */
	import IconArrowDown from '~icons/lucide/arrow-down';
	import IconArrowUp from '~icons/lucide/arrow-up';
	import IconCrosshair from '~icons/lucide/crosshair';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import FilterChips from '#lib/FilterChips.svelte';
	import { full } from '#lib/newsmix/format.js';
	import { channelPath } from '#lib/newsmix/links.js';
	import type { NetworkState } from '#lib/newsmix/networkState.svelte.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import type { NetworkNode } from '#lib/newsmix/types.js';
	import ChannelAvatar from './ChannelAvatar.svelte';

	let { net }: { net: NetworkState } = $props();

	const locale = $derived(localeState.value);
	type Figure = 'subscribers' | 'influence' | 'citedBy' | 'cited' | 'citing' | 'reliability';
	type Column = 'name' | 'community' | 'region' | Figure;
	let by = $state<Column>('citedBy');
	let down = $state(true);

	const land = (node: NetworkNode) =>
		node.region ? `${regionFlag(node.region) ?? ''} ${regionName(node.region, locale)}`.trim() : '';
	const columns = $derived<{ id: Column; label: string; figure?: boolean }[]>([
		{ id: 'name', label: m.statsChannel() },
		{ id: 'community', label: m.nmNetCommunity() },
		{ id: 'region', label: m.nmNetRegion() },
		{ id: 'subscribers', label: m.nmSubscribers(), figure: true },
		{ id: 'influence', label: m.nmNetInfluence(), figure: true },
		{ id: 'citedBy', label: m.nmNetColumnCitedBy(), figure: true },
		{ id: 'cited', label: m.nmNetTimesCited(), figure: true },
		{ id: 'citing', label: m.nmNetTimesCites(), figure: true },
		{ id: 'reliability', label: m.nmReliability(), figure: true }
	]);
	const text = (node: NetworkNode, column: Column) =>
		column === 'name'
			? node.name
			: column === 'community'
				? net.hubs.has(node.id)
					? m.nmNetOwn()
					: net.groupName(node.community, 40)
				: land(node);
	const rows = $derived.by(() => {
		const sign = down ? -1 : 1;
		const column = by;
		if (column === 'name' || column === 'community' || column === 'region') {
			const order = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
			return net.shown.toSorted(
				(a, b) =>
					// Without a value always last, whichever way it is sorted.
					Number(!text(a, column)) - Number(!text(b, column)) ||
					-sign * order.compare(text(a, column), text(b, column)) ||
					b.influence - a.influence
			);
		}
		return net.shown.toSorted(
			(a, b) =>
				Number(a[column] == null) - Number(b[column] == null) ||
				sign * ((a[column] ?? 0) - (b[column] ?? 0)) ||
				b.influence - a.influence ||
				a.id - b.id
		);
	});
	function sort(column: Column) {
		if (by === column) down = !down;
		else {
			by = column;
			down = true;
		}
	}
	const chips = $derived(
		columns.filter((column) => column.figure).map(({ id, label }) => ({ id, label }))
	);
	const figure = (value: number | null) => (value == null ? '–' : full(value, locale));
</script>

<div class="frame">
	<div class="sorting">
		<FilterChips
			small
			label={m.nmSortLabel()}
			options={chips}
			bind:value={
				() => by,
				(value) => {
					by = value;
					down = true;
				}
			}
		/>
	</div>
	{#if rows.length}
		<table>
			<caption class="sr-only">{m.nmNetTable()}</caption>
			<thead>
				<tr>
					{#each columns as column (column.id)}
						<th
							scope="col"
							class={[column.figure && 'figure', by === column.id && 'by', column.id]}
							aria-sort={by === column.id ? (down ? 'descending' : 'ascending') : undefined}
						>
							<button type="button" onclick={() => sort(column.id)}>
								{column.label}
								{#if by === column.id}
									{#if down === (column.figure ?? false)}
										<IconArrowDown class="size-3.5" aria-hidden="true" />
									{:else}
										<IconArrowUp class="size-3.5" aria-hidden="true" />
									{/if}
								{/if}
							</button>
						</th>
					{/each}
					<th class="go"><span class="sr-only">{m.nmNetShowOnMap()}</span></th>
				</tr>
			</thead>
			<tbody>
				{#each rows as node (node.id)}
					<tr>
						<th scope="row" class={['name', by === 'name' && 'by']}>
							<span class="who">
								<ChannelAvatar
									username={node.username}
									name={node.name}
									avatarUrl={node.avatar}
									size="xs"
								/>
								<span class="min-w-0">
									{#if node.tracked}
										<a href={channelPath(node.id, node.username)}>{node.name}</a>
									{:else}
										<span class="nowhere">{node.name}</span>
									{/if}
									{#if !node.tracked}
										<small>{m.nmNetUntracked()}</small>
									{:else if !node.inFeeds}
										<small>{m.nmNetNotInFeeds()}</small>
									{/if}
								</span>
							</span>
						</th>
						{#each columns.slice(1) as column (column.id)}
							<td class={[column.id, column.figure && 'figure', by === column.id && 'by']}>
								{#if column.id === 'community'}
									<span class="circle">
										<i style:--c={net.groupColor(node.community)} aria-hidden="true"></i>
										{text(node, 'community')}
									</span>
								{:else if column.id === 'region'}
									{land(node) || '–'}
								{:else}
									{figure(node[column.id as Figure])}
								{/if}
							</td>
						{/each}
						<td class="go">
							<button
								type="button"
								aria-label="{m.nmNetShowOnMap()}: {node.name}"
								title={m.nmNetShowOnMap()}
								onclick={() => net.pick(node.id, { fly: true })}
							>
								<IconCrosshair class="size-4" aria-hidden="true" />
							</button>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{:else}
		<p class="none">{m.nmAskFiltered()}</p>
	{/if}
</div>

<style>
	.frame {
		position: relative;
		height: 100%;
		overflow: auto;
		overscroll-behavior: contain;
		container-type: inline-size;
		background: var(--card);
	}
	.sorting {
		position: sticky;
		z-index: 2;
		top: 0;
		left: 0;
		border-bottom: 1px solid var(--line);
		background: var(--card);
		padding: 0.5rem 0.75rem;
	}
	table {
		width: 100%;
		border-collapse: separate;
		border-spacing: 0;
		font-size: 0.875rem;
	}
	thead {
		display: none;
	}
	tbody th {
		text-align: left;
		font-weight: inherit;
	}
	th,
	td {
		border-bottom: 1px solid color-mix(in srgb, var(--line) 65%, transparent);
		padding: 0.4rem 0.75rem;
		vertical-align: middle;
	}
	/* Narrow: the name and the figure it is sorted by. */
	td:not(.by, .go) {
		display: none;
	}
	.figure {
		font-variant-numeric: tabular-nums;
		text-align: right;
	}
	td.by {
		font-weight: 750;
		color: var(--strong);
	}
	.who {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.6rem;
	}
	a,
	.nowhere {
		display: block;
		max-width: 44cqw;
		overflow: hidden;
		font-weight: 650;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--strong);
	}
	a:hover {
		text-decoration: underline;
		text-underline-offset: 0.15em;
	}
	small {
		display: block;
		font-size: 0.75rem;
		color: var(--muted);
	}
	.circle {
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}
	i {
		width: 0.6rem;
		height: 0.6rem;
		flex: none;
		border-radius: 999px;
		background: var(--c);
	}
	.go {
		width: 3.25rem;
		padding: 0.2rem 0.4rem;
	}
	.go button {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		place-items: center;
		border-radius: 999px;
		color: var(--muted);
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	.go button:hover {
		background: var(--accent-soft);
		color: var(--accent);
	}
	tbody tr:hover {
		background: color-mix(in srgb, var(--accent) 5%, transparent);
	}
	.none {
		padding: 3rem 1.5rem;
		text-align: center;
		color: var(--muted);
	}
	button:focus-visible,
	a:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	@container (width >= 46rem) {
		.sorting {
			display: none;
		}
		thead {
			display: table-header-group;
		}
		td:not(.by, .go) {
			display: table-cell;
		}
		thead th {
			position: sticky;
			z-index: 2;
			top: 0;
			border-bottom: 1px solid var(--line);
			background: var(--card);
			padding: 0;
		}
		thead button {
			display: inline-flex;
			width: 100%;
			min-height: 2.75rem;
			align-items: center;
			gap: 0.25rem;
			padding: 0.4rem 0.75rem;
			font-size: 0.78rem;
			font-weight: 700;
			line-height: 1.2;
			text-align: inherit;
			color: var(--muted);
		}
		thead .figure button {
			justify-content: flex-end;
		}
		thead button:hover,
		thead .by button {
			color: var(--strong);
		}
		a,
		.nowhere {
			max-width: 15rem;
		}
		.circle,
		.region {
			white-space: nowrap;
		}
	}
	@container (width >= 46rem) and (width < 66rem) {
		th.region:not(.by),
		td.region:not(.by),
		th.reliability:not(.by),
		td.reliability:not(.by),
		th.cited:not(.by),
		td.cited:not(.by) {
			display: none;
		}
	}
</style>
