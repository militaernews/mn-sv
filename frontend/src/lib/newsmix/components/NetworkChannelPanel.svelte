<script lang="ts">
	/** Details of the channel selected in the network: who cites it, whom it
	 * cites (forwards vs mentions), its community and reliability. */
	import IconX from '~icons/lucide/x';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconArrowDownLeft from '~icons/lucide/arrow-down-left';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import IconCrosshair from '~icons/lucide/crosshair';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import { channelLink } from '#lib/newsmix/links.js';
	import type { Partner } from '#lib/newsmix/networkUi.js';
	import type { NetworkNode } from '#lib/newsmix/types.js';
	import ChannelAvatar from './ChannelAvatar.svelte';
	import ChannelLink from './ChannelLink.svelte';
	import ReliabilityBadge from './ReliabilityBadge.svelte';
	import OfficialBadge from './OfficialBadge.svelte';

	interface Props {
		node: NetworkNode;
		byId: Map<number, NetworkNode>;
		incoming: Partner[];
		outgoing: Partner[];
		similar: { node: NetworkNode; value: number }[];
		community: { label: string; color: string } | null;
		onselect: (node: NetworkNode) => void;
		onclose: () => void;
	}

	let { node, byId, incoming, outgoing, similar, community, onselect, onclose }: Props = $props();

	const locale = $derived(localeState.value);
	const LIMIT = 6;
	const linkOf = (channel: NetworkNode) => channelLink(channel.id, channel.username);
	const link = $derived(linkOf(node));
	const region = $derived(
		node.region
			? `${regionFlag(node.region) ?? ''} ${regionName(node.region, locale)}`.trim()
			: m.nmNetNoRegion()
	);
	const metrics = $derived([
		{ label: m.nmSubscribers(), value: node.subscribers },
		{ label: m.nmNetInfluence(), value: node.influence },
		{ label: m.nmMetricCited(), value: node.cited },
		{ label: m.nmMetricCiting(), value: node.citing }
	]);
	const groups = $derived([
		{
			key: 'in',
			title: m.nmNetIncoming(),
			icon: IconArrowDownLeft,
			tone: 'text-[var(--nm-in)]',
			list: incoming.slice(0, LIMIT)
		},
		{
			key: 'out',
			title: m.nmNetOutgoing(),
			icon: IconArrowUpRight,
			tone: 'text-[var(--nm-out)]',
			list: outgoing.slice(0, LIMIT)
		}
	]);
	const max = $derived(Math.max(1, ...[...incoming, ...outgoing].map((entry) => entry.weight)));
</script>

<!-- Names open the channel; the crosshair walks the map over to it instead. -->
{#snippet locate(other: NetworkNode)}
	<button
		type="button"
		class="btn btn-square btn-ghost btn-xs pointer-coarse:btn-sm shrink-0"
		aria-label="{m.nmNetShowOnMap()}: {other.name}"
		title={m.nmNetShowOnMap()}
		onclick={() => onselect(other)}
	>
		<IconCrosshair class="size-3.5" aria-hidden="true" />
	</button>
{/snippet}

<div class="flex items-start gap-3">
	<ChannelAvatar username={node.username} name={node.name} avatarUrl={node.avatar} size="sm" />
	<div class="min-w-0 flex-1">
		<h2 class="truncate text-lg leading-tight font-bold">
			<ChannelLink {link} class="hover:underline">{node.name}</ChannelLink>
		</h2>
		<p class="truncate text-xs text-base-content/60">
			{#if node.username}@{node.username} ·{/if}
			{region}
		</p>
		{#if node.official}<span class="mt-1 inline-flex"><OfficialBadge size="xs" /></span>{/if}
	</div>
	<button
		type="button"
		class="n-icon-button shrink-0"
		onclick={onclose}
		aria-label={m.nmNetClear()}
	>
		<IconX class="size-4" aria-hidden="true" />
	</button>
</div>

<div class="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
	{#if community}
		<span class="n-chip">
			<span class="size-2.5 rounded-full" style:background={community.color} aria-hidden="true"
			></span>
			<span class="sr-only">{m.nmNetCommunity()}:</span>
			{community.label}
		</span>
	{/if}
	{#if !node.tracked}
		<span class="n-chip is-dashed" title={m.nmNetUntrackedHint()}>{m.nmNetUntracked()}</span>
	{:else if !node.inFeeds}
		<span class="n-chip is-dashed" title={m.nmNetNotInFeedsHint()}>{m.nmNetNotInFeeds()}</span>
	{/if}
</div>
{#if !node.tracked}
	<p class="mt-1 text-xs text-base-content/60">{m.nmNetUntrackedHint()}</p>
{:else if !node.inFeeds}
	<p class="mt-1 text-xs text-base-content/60">{m.nmNetNotInFeedsHint()}</p>
{/if}

<dl class="mt-3 grid grid-cols-2 gap-2 text-xs">
	{#each metrics as metric (metric.label)}
		<div class="n-metric">
			<dt class="text-base-content/60">{metric.label}</dt>
			<dd class="text-base font-extrabold tabular-nums">
				{metric.value == null ? '–' : full(metric.value, locale)}
			</dd>
		</div>
	{/each}
</dl>

<div class="mt-3">
	<ReliabilityBadge
		value={node.reliability}
		corroborated={node.corroborated}
		original={node.original}
	/>
</div>

{#each groups as group (group.key)}
	{const Icon = $derived(group.icon)}
	<h3 class="n-group-title">
		<Icon class="size-3.5 {group.tone}" aria-hidden="true" />
		{group.title}
	</h3>
	{#if group.list.length}
		<ul class="mt-1.5 grid gap-1.5">
			{#each group.list as entry (entry.id)}
				{const other = $derived(byId.get(entry.id))}
				{#if other}
					<li class="n-partner">
						<span class="flex items-center gap-2">
							<ChannelLink
								link={linkOf(other)}
								class="min-w-0 flex-1 truncate text-sm font-semibold hover:underline pointer-coarse:py-2"
								>{other.name}</ChannelLink
							>
							<span class="text-xs font-semibold tabular-nums">{full(entry.weight, locale)}</span>
							{@render locate(other)}
						</span>
						<!-- Forwards (solid) and mentions (light), relative to the strongest link. -->
						<span
							class="mt-1 flex h-1.5 overflow-hidden rounded-full bg-base-200"
							style:width="{Math.max(4, (entry.weight / max) * 100)}%"
							aria-hidden="true"
						>
							<span
								class="h-full bg-current {group.tone}"
								style:width="{(entry.forwards / entry.weight) * 100}%"
							></span>
							<span class="h-full flex-1 bg-current opacity-35 {group.tone}"></span>
						</span>
						<span class="mt-0.5 block text-[11px] text-base-content/60">
							{m.nmNetForwardsMentions({
								forwards: full(entry.forwards, locale),
								mentions: full(entry.mentions, locale)
							})}
						</span>
					</li>
				{/if}
			{/each}
		</ul>
	{:else}
		<p class="mt-1 text-xs text-base-content/60">{m.nmNetNone()}</p>
	{/if}
{/each}

{#if similar.length}
	<h3 class="n-group-title">{m.nmNetSimilar()}</h3>
	<ul class="mt-1.5 grid gap-1">
		{#each similar as entry (entry.node.id)}
			<li class="flex items-center gap-2 rounded-lg px-1.5 hover:bg-base-200">
				<ChannelLink
					link={linkOf(entry.node)}
					class="min-w-0 flex-1 truncate py-1 text-sm hover:underline pointer-coarse:py-2"
					>{entry.node.name}</ChannelLink
				>
				<span class="text-xs text-base-content/60 tabular-nums"
					>{Math.round(entry.value * 100)}%</span
				>
				{@render locate(entry.node)}
			</li>
		{/each}
	</ul>
{/if}

{#if link}
	<ChannelLink
		{link}
		class="mt-4 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-ink)] transition hover:brightness-110"
	>
		{link.external ? m.nmOpenTelegram() : m.nmNetOpenChannel()}
		<IconArrowRight class="size-4" aria-hidden="true" />
	</ChannelLink>
{/if}

<style>
	.n-icon-button {
		display: inline-grid;
		width: 2rem;
		height: 2rem;
		place-items: center;
		border-radius: 999px;
		color: var(--muted);
	}
	.n-icon-button:hover {
		background: var(--bg-2);
		color: var(--strong);
	}
	.n-chip {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		padding: 0.1rem 0.5rem;
		font-weight: 600;
		color: var(--muted);
	}
	.n-chip.is-dashed {
		border-style: dashed;
	}
	.n-metric {
		border-radius: 0.55rem;
		background: var(--bg-2);
		padding: 0.4rem 0.5rem;
	}
	.n-group-title {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		margin-top: 1rem;
		font-size: 0.65rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.n-partner {
		border-radius: 0.5rem;
		padding: 0 0.375rem 0.25rem;
	}
	.n-partner:hover {
		background: var(--bg-2);
	}
</style>
