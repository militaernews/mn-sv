<script lang="ts">
	/** The network's communities as text: the same clusters as the map, readable
	 * without it (keyboard, screen readers, small screens). */
	import IconMap from '~icons/lucide/map';
	import { SvelteSet } from 'svelte/reactivity';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import type { CommunitySummary } from '#lib/newsmix/networkUi.js';
	import type { NetworkNode } from '#lib/newsmix/types.js';
	import ChannelAvatar from './ChannelAvatar.svelte';

	interface Props {
		summaries: CommunitySummary[];
		label: (id: number) => string;
		color: (id: number) => string;
		selected: number | null;
		onselect: (node: NetworkNode) => void;
		onshow: (id: number) => void;
	}

	let { summaries, label, color, selected, onselect, onshow }: Props = $props();

	const locale = $derived(localeState.value);
	const LIMIT = 12;
	const expanded = new SvelteSet<number>();
	const regionLabel = (region: string) =>
		`${regionFlag(region) ?? ''} ${regionName(region, locale)}`.trim();
</script>

<p class="mb-3 text-sm text-base-content/70">{m.nmNetCommunitiesLead()}</p>
<ol class="grid gap-3 sm:grid-cols-2">
	{#each summaries as summary (summary.id)}
		{@const open = expanded.has(summary.id)}
		{@const shown = open ? summary.members : summary.members.slice(0, LIMIT)}
		<li
			class="rounded-box border border-base-300/60 bg-base-100 p-3"
			style:border-left="4px solid {color(summary.id)}"
		>
			<div class="flex items-start gap-2">
				<div class="min-w-0 flex-1">
					<h3 class="truncate font-bold">{label(summary.id)}</h3>
					<p class="text-xs text-base-content/60">
						{m.nmNetMembers({ count: full(summary.members.length, locale) })}
						{#if summary.internal}
							· {m.nmNetInternal({ count: full(summary.internal, locale) })}
						{/if}
						{#if summary.outsideFeeds}
							· {m.nmNetStatOutside({ count: full(summary.outsideFeeds, locale) })}
						{/if}
					</p>
				</div>
				{#if summary.id >= 0}
					<button
						type="button"
						class="btn btn-square btn-ghost btn-sm"
						onclick={() => onshow(summary.id)}
						aria-label="{m.nmNetShowOnMap()}: {label(summary.id)}"
						title={m.nmNetShowOnMap()}
					>
						<IconMap class="size-4" aria-hidden="true" />
					</button>
				{/if}
			</div>
			{#if summary.regions.length || summary.languages.length}
				<p class="mt-1 text-xs text-base-content/70">
					{summary.regions.map((entry) => regionLabel(entry.value)).join(', ')}
					{#if summary.regions.length && summary.languages.length}·{/if}
					{summary.languages.map((entry) => entry.value).join(', ')}
				</p>
			{/if}
			{#if summary.linkedWith.length}
				<p class="mt-1 text-xs text-base-content/70">
					<span class="font-semibold">{m.nmNetLinkedWith()}:</span>
					{summary.linkedWith
						.map((entry) => `${label(entry.id)} (${full(entry.weight, locale)})`)
						.join(', ')}
				</p>
			{/if}
			<ul class="mt-2 flex flex-wrap gap-1.5">
				{#each shown as node (node.id)}
					<li>
						<button
							type="button"
							class="flex max-w-[14rem] items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-0.5 text-xs hover:bg-base-200 {node.id ===
							selected
								? 'border-[var(--accent)] bg-[var(--accent-soft)]'
								: 'border-base-300/70'} {node.inFeeds ? '' : 'border-dashed'}"
							aria-pressed={node.id === selected}
							onclick={() => onselect(node)}
						>
							<ChannelAvatar
								username={node.username}
								name={node.name}
								avatarUrl={node.avatar}
								size="xs"
							/>
							<span class="truncate">{node.name}</span>
							{#if !node.inFeeds}<span class="sr-only">({m.nmNetNotInFeeds()})</span>{/if}
						</button>
					</li>
				{/each}
			</ul>
			{#if summary.members.length > LIMIT}
				<button
					type="button"
					class="btn mt-2 btn-ghost btn-xs"
					aria-expanded={open}
					onclick={() => (open ? expanded.delete(summary.id) : expanded.add(summary.id))}
				>
					{open
						? m.nmNetLess()
						: m.nmNetMore({ count: full(summary.members.length - LIMIT, locale) })}
				</button>
			{/if}
		</li>
	{/each}
</ol>
