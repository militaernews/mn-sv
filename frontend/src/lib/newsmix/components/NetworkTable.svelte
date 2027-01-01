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

	const RANGE_HIDDEN = new Set<Column>(['region', 'reliability', 'cited']);
	const hiddenAt = (column: Column) => {
		if (by === column) return '';
		return RANGE_HIDDEN.has(column)
			? 'hidden @min-[66rem]:table-cell'
			: 'hidden @min-[46rem]:table-cell';
	};
	const hiddenHeadAt = (column: Column) =>
		by !== column && RANGE_HIDDEN.has(column) ? '@min-[46rem]:@max-[66rem]:hidden' : '';
	const cell =
		'border-b border-[color-mix(in_srgb,var(--line)_65%,transparent)] px-3 py-[0.4rem] align-middle';
	const head =
		'border-b border-[color-mix(in_srgb,var(--line)_65%,transparent)] px-3 py-[0.4rem] align-middle @min-[46rem]:sticky @min-[46rem]:top-0 @min-[46rem]:z-2 @min-[46rem]:border-line @min-[46rem]:bg-card @min-[46rem]:p-0';
	const go = 'w-[3.25rem] px-[0.4rem] py-[0.2rem]';
	const link =
		'block max-w-[44cqw] overflow-hidden text-ellipsis whitespace-nowrap font-[650] text-strong hover:underline hover:underline-offset-[0.15em] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px] @min-[46rem]:max-w-60';
</script>

<div class="@container relative h-full overflow-auto overscroll-contain bg-card">
	<div class="sticky top-0 left-0 z-2 border-b border-line bg-card px-3 py-2 @min-[46rem]:hidden">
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
		<table class="w-full border-separate border-spacing-0 text-sm">
			<caption class="sr-only">{m.nmNetTable()}</caption>
			<thead class="hidden @min-[46rem]:table-header-group">
				<tr>
					{#each columns as column (column.id)}
						<th
							scope="col"
							class="{head} {column.figure ? 'text-right' : ''} {hiddenHeadAt(
								column.id
							)} {column.id === 'region' ? '@min-[46rem]:whitespace-nowrap' : ''}"
							aria-sort={by === column.id ? (down ? 'descending' : 'ascending') : undefined}
						>
							<button
								type="button"
								class="inline-flex min-h-11 w-full items-center gap-1 px-3 py-[0.4rem] text-left text-[0.78rem] leading-[1.2] font-bold {by ===
								column.id
									? 'text-strong'
									: 'text-muted hover:text-strong'} {column.figure ? 'justify-end' : ''}"
								onclick={() => sort(column.id)}
							>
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
					<th scope="col" class="{go} {head}">
						<span class="sr-only">{m.nmNetShowOnMap()}</span>
					</th>
				</tr>
			</thead>
			<tbody>
				{#each rows as node (node.id)}
					<tr class="hover:bg-[color-mix(in_srgb,var(--accent)_5%,transparent)]">
						<th scope="row" class="text-left font-[inherit]">
							<span class="flex min-w-0 items-center gap-[0.6rem]">
								<ChannelAvatar
									username={node.username}
									name={node.name}
									avatarUrl={node.avatar}
									size="xs"
								/>
								<span class="min-w-0">
									{#if node.tracked}
										<a class={link} href={channelPath(node.id, node.username)}>{node.name}</a>
									{:else}
										<span
											class="block max-w-[44cqw] overflow-hidden text-ellipsis whitespace-nowrap font-[650] text-strong @min-[46rem]:max-w-60"
											>{node.name}</span
										>
									{/if}
									{#if !node.tracked}
										<small class="block text-xs text-muted">{m.nmNetUntracked()}</small>
									{:else if !node.inFeeds}
										<small class="block text-xs text-muted">{m.nmNetNotInFeeds()}</small>
									{/if}
								</span>
							</span>
						</th>
						{#each columns.slice(1) as column (column.id)}
							<td
								class="{cell} {column.figure ? 'tabular-nums text-right' : ''} {by === column.id
									? 'font-[750] text-strong'
									: hiddenAt(column.id)} {column.id === 'region'
									? '@min-[46rem]:whitespace-nowrap'
									: ''}"
							>
								{#if column.id === 'community'}
									<span class="flex items-center gap-[0.45rem] @min-[46rem]:whitespace-nowrap">
										<i
											class="size-[0.6rem] flex-none rounded-full bg-[var(--c)]"
											style:--c={net.groupColor(node.community)}
											aria-hidden="true"
										></i>
										{text(node, 'community')}
									</span>
								{:else if column.id === 'region'}
									{land(node) || '–'}
								{:else}
									{figure(node[column.id as Figure])}
								{/if}
							</td>
						{/each}
						<td class="{cell} {go}">
							<button
								type="button"
								class="grid size-11 place-items-center rounded-full text-muted transition-[background-color,color] duration-150 ease-[ease] hover:bg-accent-soft hover:text-accent focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px] motion-reduce:transition-none"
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
		<p class="px-6 py-12 text-center text-muted">{m.nmAskFiltered()}</p>
	{/if}
</div>
