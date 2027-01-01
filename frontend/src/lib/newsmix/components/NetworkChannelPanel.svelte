<script lang="ts">
	/** The channel picked in the network: who cites it, whom it cites and where to go from here.
	 *  Every channel in these lists can be the next one, so the map can be walked. */
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconArrowDownLeft from '~icons/lucide/arrow-down-left';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import IconPlus from '~icons/lucide/plus';
	import IconRoute from '~icons/lucide/route';
	import IconSend from '~icons/lucide/send';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { compact, full } from '#lib/newsmix/format.js';
	import { channelPath } from '#lib/newsmix/links.js';
	import type { NetworkState } from '#lib/newsmix/networkState.svelte.js';
	import type { Partner } from '#lib/newsmix/networkUi.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import type { NetworkNode } from '#lib/newsmix/types.js';
	import ChannelAvatar from './ChannelAvatar.svelte';
	import NetworkRow from './NetworkRow.svelte';
	import OfficialBadge from './OfficialBadge.svelte';
	import ReliabilityBadge from './ReliabilityBadge.svelte';

	interface Props {
		net: NetworkState;
		node: NetworkNode;
		/** May suggest a channel for the catalogue. */
		member?: boolean;
	}
	let { net, node, member = false }: Props = $props();

	const locale = $derived(localeState.value);
	const n = (value: number) => full(value, locale);
	const LIMIT = 6;
	/** Lists that are shown in full, each of one channel. */
	let unfolded = $state<string[]>([]);
	const isFull = (list: string) => unfolded.includes(`${node.id}-${list}`);
	function unfold(list: string) {
		const key = `${node.id}-${list}`;
		unfolded = isFull(list) ? unfolded.filter((entry) => entry !== key) : [...unfolded, key];
	}

	const own = $derived(net.hubs.has(node.id));
	const incoming = $derived(net.partners?.incoming ?? []);
	const outgoing = $derived(net.partners?.outgoing ?? []);
	const groups = $derived([
		{ key: 'in' as const, title: m.nmNetIncoming(), icon: IconArrowDownLeft, list: incoming },
		{ key: 'out' as const, title: m.nmNetOutgoing(), icon: IconArrowUpRight, list: outgoing }
	]);
	const most = $derived(Math.max(1, ...[...incoming, ...outgoing].map((entry) => entry.weight)));
	const sum = (list: Partner[]) => list.reduce((total, entry) => total + entry.weight, 0);
	const metrics = $derived([
		{
			label: m.nmSubscribers(),
			value: node.subscribers == null ? '–' : compact(node.subscribers, locale)
		},
		{ label: m.nmNetInfluence(), value: n(node.influence) },
		{ label: m.nmNetTimesCited(), value: n(sum(incoming)) },
		{ label: m.nmNetTimesCites(), value: n(sum(outgoing)) }
	]);
	const suggest = $derived(
		`/newsmix/channel/new?${new URLSearchParams({
			channelId: String(node.id),
			channelName: node.name,
			...(node.username && { username: node.username })
		})}`
	);

	const chip =
		'inline-flex min-h-7 items-center gap-[0.4rem] rounded-full border border-line px-[0.7rem] py-[0.1rem] text-[0.78rem] font-semibold text-ink';
	const chipButton = `relative transition-colors duration-150 ease-[ease] hover:border-accent focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 motion-reduce:transition-none [&::after]:absolute [&::after]:inset-x-0 [&::after]:inset-y-[-0.5rem] [&::after]:content-['']`;
	const act =
		'inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line px-4 text-[0.85rem] font-[650] text-strong transition-[border-color,filter] duration-150 ease-[ease] hover:border-accent focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 motion-reduce:transition-none';
	const actMain = 'border-accent bg-accent text-accent-ink hover:brightness-[1.08]';
	const fold =
		'inline-flex min-h-11 items-center text-[0.85rem] font-[650] text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2';
	const how = 'px-2 pt-2 text-[0.78rem] leading-[1.45] text-muted';
	const fact =
		'rounded-[0.7rem] bg-[color-mix(in_srgb,var(--bg-2)_60%,transparent)] px-[0.65rem] py-2';
	const heading =
		'flex items-center gap-[0.35rem] px-2 pt-[1.1rem] pb-1 text-[0.85rem] font-bold text-strong';
</script>

<div class="flex items-center gap-2.5 p-[0.7rem_0.5rem_0.4rem]" data-lead>
	<button
		type="button"
		class="grid size-11 flex-none place-items-center -ml-[0.6rem] rounded-full text-muted transition-[background-color,color] duration-150 ease-[ease] hover:bg-accent-soft hover:text-strong focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 motion-reduce:transition-none"
		aria-label={m.nmNetBack()}
		title={m.nmNetBack()}
		onclick={() => net.back()}
	>
		<IconArrowLeft class="size-5" aria-hidden="true" />
	</button>
	<ChannelAvatar username={node.username} name={node.name} avatarUrl={node.avatar} size="sm" />
	<div class="min-w-0 flex-1" aria-live="polite">
		<h2
			class="overflow-hidden text-ellipsis whitespace-nowrap text-[1.05rem] leading-[1.25] font-extrabold text-strong"
		>
			{#if node.tracked}<a
					class="hover:underline hover:underline-offset-[0.15em]"
					href={channelPath(node.id, node.username)}>{node.name}</a
				>{:else}{node.name}{/if}
		</h2>
		<p class="mt-[0.2rem] text-sm leading-[1.4] text-ink">
			{#if own}
				{m.nmNetFedBy({ count: n(node.citedBy) })}
			{:else}
				{m.nmNetInOut({ cited: n(incoming.length), cites: n(outgoing.length) })}
			{/if}
		</p>
	</div>
</div>

<p class="flex flex-wrap items-center gap-[0.4rem] px-2 pt-2">
	{#if own}
		<span class={chip}>{m.nmNetOwn()}</span>
	{:else}
		{#if node.community >= 0}
			<button
				type="button"
				class="{chip} {chipButton}"
				onclick={() => net.community(node.community)}
			>
				<span
					class="size-[0.6rem] rounded-full bg-[var(--c)]"
					style:--c={net.groupColor(node.community)}
					aria-hidden="true"
				></span>
				{net.groupName(node.community, 40)}
			</button>
		{/if}
		{#if node.region}
			<span class={chip}>{regionFlag(node.region)} {regionName(node.region, locale)}</span>
		{/if}
		{#if !node.tracked}
			<span class="{chip} border-dashed border-muted!">{m.nmNetUntracked()}</span>
		{:else if !node.inFeeds}
			<span class="{chip} border-dashed border-muted!">{m.nmNetNotInFeeds()}</span>
		{/if}
		{#if node.official}<OfficialBadge size="sm" />{/if}
	{/if}
</p>
{#if !own && !node.inFeeds}
	<p class={how}>{node.tracked ? m.nmNetNotInFeedsHint() : m.nmNetUntrackedHint()}</p>
{/if}

<div class="flex flex-wrap gap-2 px-2 pt-3">
	{#if node.tracked}
		<a class="{act} {actMain}" href={channelPath(node.id, node.username)}>
			{m.nmNetOpenChannel()}
			<IconArrowRight class="size-4" aria-hidden="true" />
		</a>
	{:else}
		{#if member}
			<a class="{act} {actMain}" href={suggest}>
				<IconPlus class="size-4" aria-hidden="true" />
				{m.nmNetSuggest()}
			</a>
		{/if}
		{#if node.username}
			<a class={act} href="https://t.me/{node.username}" target="_blank" rel="noopener noreferrer">
				<IconSend class="size-4" aria-hidden="true" />
				{m.nmOpenTelegram()}
			</a>
		{/if}
	{/if}
	{#if !own}
		<button type="button" class={act} onclick={() => net.connect(node.id, null)}>
			<IconRoute class="size-4" aria-hidden="true" />
			{m.nmNetConnect()}
		</button>
	{/if}
</div>

{#if !own}
	<dl class="grid grid-cols-2 gap-2 px-2 pt-[0.85rem]">
		{#each metrics as metric (metric.label)}
			<div class={fact}>
				<dt class="text-xs text-muted">{metric.label}</dt>
				<dd class="text-[1.1rem] font-extrabold tabular-nums text-strong">{metric.value}</dd>
			</div>
		{/each}
	</dl>
	{#if node.reliability != null || node.corroborated != null || node.original != null}
		<div class="px-2 pt-3">
			<ReliabilityBadge
				value={node.reliability}
				corroborated={node.corroborated}
				original={node.original}
			/>
		</div>
	{/if}

	{#each groups as group (group.key)}
		{const Icon = $derived(group.icon)}
		{const shown = $derived(isFull(group.key) ? group.list : group.list.slice(0, LIMIT))}
		<h3 class={heading}>
			<Icon
				class="size-4 {group.key === 'in' ? 'text-[var(--nm-in)]' : 'text-[var(--nm-out)]'}"
				aria-hidden="true"
			/>
			{group.title}
			<span class="font-medium tabular-nums text-muted">{n(group.list.length)}</span>
		</h3>
		{#if group.list.length}
			{#key node.id}
				<ul>
					{#each shown as entry (entry.id)}
						<NetworkRow
							{net}
							node={net.byId.get(entry.id)!}
							value={n(entry.weight)}
							note={m.nmNetForwardsMentions({
								forwards: n(entry.forwards),
								mentions: n(entry.mentions)
							})}
							share={entry.weight / most}
							solid={entry.forwards / entry.weight}
							tone={group.key}
						/>
					{/each}
				</ul>
			{/key}
			{#if group.list.length > LIMIT}
				<button
					type="button"
					class="{fold} ml-2"
					aria-expanded={isFull(group.key)}
					onclick={() => unfold(group.key)}
				>
					{isFull(group.key) ? m.nmNetLess() : m.nmNetMore({ count: n(group.list.length - LIMIT) })}
				</button>
			{/if}
		{:else}
			<p class={how}>{m.nmNetNone()}</p>
		{/if}
	{/each}
{/if}

{#if net.routed.length}
	{const shown = $derived(isFull('routes') ? net.routed : net.routed.slice(0, LIMIT))}
	<h3 class={heading}>
		{own ? m.nmNetSources() : m.nmNetGoesTo()}
		<span class="font-medium tabular-nums text-muted">{n(net.routed.length)}</span>
	</h3>
	<ul>
		{#each shown as entry (entry.id)}
			<NetworkRow
				{net}
				node={net.byId.get(entry.id)!}
				value={n(entry.forwards)}
				share={entry.forwards / net.routed[0].forwards}
			/>
		{/each}
	</ul>
	{#if net.routed.length > LIMIT}
		<button
			type="button"
			class="{fold} ml-2"
			aria-expanded={isFull('routes')}
			onclick={() => unfold('routes')}
		>
			{isFull('routes') ? m.nmNetLess() : m.nmNetMore({ count: n(net.routed.length - LIMIT) })}
		</button>
	{/if}
	<p class={how}>{m.nmNetRoutesHow()}</p>
{/if}

{#if net.similar.length}
	<h3 class={heading}>{m.nmNetSimilar()}</h3>
	<ul>
		{#each net.similar as entry (entry.id)}
			<NetworkRow
				{net}
				node={net.byId.get(entry.id)!}
				note={m.nmNetShared({ count: n(entry.shared) })}
			/>
		{/each}
	</ul>
	<p class={how}>{m.nmNetSimilarHow()}</p>
{/if}
