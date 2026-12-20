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
	import { channelLink } from '#lib/newsmix/links.js';
	import ChannelAvatar from './ChannelAvatar.svelte';
	import ChannelLink from './ChannelLink.svelte';

	interface Props {
		summaries: CommunitySummary[];
		label: (id: number) => string;
		color: (id: number) => string;
		selected: number | null;
		onshow: (id: number) => void;
	}

	let { summaries, label, color, selected, onshow }: Props = $props();

	const locale = $derived(localeState.value);
	const LIMIT = 12;
	const expanded = new SvelteSet<number>();
	const regionLabel = (region: string) =>
		`${regionFlag(region) ?? ''} ${regionName(region, locale)}`.trim();
</script>

<p class="mb-3 text-sm text-base-content/70">{m.nmNetCommunitiesLead()}</p>
<ol class="grid gap-3 sm:grid-cols-2">
	{#each summaries as summary (summary.id)}
		{const open = $derived(expanded.has(summary.id))}
		{const shown = $derived(open ? summary.members : summary.members.slice(0, LIMIT))}
		<li class="nc-card" style="border-left-color: {color(summary.id)}">
			<div class="flex items-start gap-2">
				<div class="min-w-0 flex-1">
					<h3 class="flex items-center gap-1.5 font-bold">
						<span
							class="size-2 shrink-0 rounded-full"
							style:background={color(summary.id)}
							aria-hidden="true"
						></span>
						<span class="truncate">{label(summary.id)}</span>
					</h3>
					<p class="mt-0.5 text-xs text-base-content/60">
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
						class="nc-icon"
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
						<ChannelLink
							link={channelLink(node.id, node.username)}
							class="flex max-w-[14rem] items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-0.5 text-xs hover:bg-base-200 pointer-coarse:py-1.5 {node.id ===
							selected
								? 'border-[var(--accent)] bg-[var(--accent-soft)]'
								: 'border-base-300/70'} {node.inFeeds ? '' : 'border-dashed'}"
						>
							<ChannelAvatar
								username={node.username}
								name={node.name}
								avatarUrl={node.avatar}
								size="xs"
							/>
							<span class="truncate">{node.name}</span>
							{#if !node.inFeeds}<span class="sr-only">({m.nmNetNotInFeeds()})</span>{/if}
						</ChannelLink>
					</li>
				{/each}
			</ul>
			{#if summary.members.length > LIMIT}
				<button
					type="button"
					class="nc-more"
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

<style>
	.nc-card {
		border: 1px solid var(--line);
		border-left: 3px solid var(--line);
		border-radius: 0.75rem;
		background: var(--card);
		padding: 0.75rem;
	}
	.nc-icon {
		display: inline-grid;
		width: 1.9rem;
		height: 1.9rem;
		flex-shrink: 0;
		place-items: center;
		border-radius: 999px;
		color: var(--muted);
	}
	.nc-icon:hover {
		background: var(--bg-2);
		color: var(--accent);
	}
	.nc-more {
		margin-top: 0.5rem;
		border-radius: 999px;
		padding: 0.15rem 0.6rem;
		font-size: 0.7rem;
		font-weight: 700;
		color: var(--accent);
	}
	.nc-more:hover {
		background: var(--accent-soft);
	}
</style>
