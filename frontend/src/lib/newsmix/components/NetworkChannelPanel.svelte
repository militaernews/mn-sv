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
</script>

<div class="lead flex items-center gap-2.5" data-lead>
	<button
		type="button"
		class="back"
		aria-label={m.nmNetBack()}
		title={m.nmNetBack()}
		onclick={() => net.back()}
	>
		<IconArrowLeft class="size-5" aria-hidden="true" />
	</button>
	<ChannelAvatar username={node.username} name={node.name} avatarUrl={node.avatar} size="sm" />
	<div class="min-w-0 flex-1" aria-live="polite">
		<h2>
			{#if node.tracked}<a href={channelPath(node.id, node.username)}>{node.name}</a
				>{:else}{node.name}{/if}
		</h2>
		<p class="line">
			{#if own}
				{m.nmNetFedBy({ count: n(node.citedBy) })}
			{:else}
				{m.nmNetInOut({ cited: n(incoming.length), cites: n(outgoing.length) })}
			{/if}
		</p>
	</div>
</div>

<p class="about">
	{#if own}
		<span class="chip">{m.nmNetOwn()}</span>
	{:else}
		{#if node.community >= 0}
			<button type="button" class="chip" onclick={() => net.community(node.community)}>
				<span class="dot" style:--c={net.groupColor(node.community)} aria-hidden="true"></span>
				{net.groupName(node.community, 40)}
			</button>
		{/if}
		{#if node.region}
			<span class="chip">{regionFlag(node.region)} {regionName(node.region, locale)}</span>
		{/if}
		{#if !node.tracked}
			<span class="chip dashed">{m.nmNetUntracked()}</span>
		{:else if !node.inFeeds}
			<span class="chip dashed">{m.nmNetNotInFeeds()}</span>
		{/if}
		{#if node.official}<OfficialBadge size="sm" />{/if}
	{/if}
</p>
{#if !own && !node.inFeeds}
	<p class="how">{node.tracked ? m.nmNetNotInFeedsHint() : m.nmNetUntrackedHint()}</p>
{/if}

<div class="acts">
	{#if node.tracked}
		<a class="act main" href={channelPath(node.id, node.username)}>
			{m.nmNetOpenChannel()}
			<IconArrowRight class="size-4" aria-hidden="true" />
		</a>
	{:else}
		{#if member}
			<a class="act main" href={suggest}>
				<IconPlus class="size-4" aria-hidden="true" />
				{m.nmNetSuggest()}
			</a>
		{/if}
		{#if node.username}
			<a class="act" href="https://t.me/{node.username}" target="_blank" rel="noopener noreferrer">
				<IconSend class="size-4" aria-hidden="true" />
				{m.nmOpenTelegram()}
			</a>
		{/if}
	{/if}
	{#if !own}
		<button type="button" class="act" onclick={() => net.connect(node.id, null)}>
			<IconRoute class="size-4" aria-hidden="true" />
			{m.nmNetConnect()}
		</button>
	{/if}
</div>

{#if !own}
	<dl class="facts">
		{#each metrics as metric (metric.label)}
			<div>
				<dt>{metric.label}</dt>
				<dd>{metric.value}</dd>
			</div>
		{/each}
	</dl>
	{#if node.reliability != null || node.corroborated != null || node.original != null}
		<div class="rated">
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
		<h3 class={group.key}>
			<Icon class="size-4" aria-hidden="true" />
			{group.title}
			<span class="count">{n(group.list.length)}</span>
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
					class="unfold"
					aria-expanded={isFull(group.key)}
					onclick={() => unfold(group.key)}
				>
					{isFull(group.key) ? m.nmNetLess() : m.nmNetMore({ count: n(group.list.length - LIMIT) })}
				</button>
			{/if}
		{:else}
			<p class="how">{m.nmNetNone()}</p>
		{/if}
	{/each}
{/if}

{#if net.routed.length}
	{const shown = $derived(isFull('routes') ? net.routed : net.routed.slice(0, LIMIT))}
	<h3>
		{own ? m.nmNetSources() : m.nmNetGoesTo()}
		<span class="count">{n(net.routed.length)}</span>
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
			class="unfold"
			aria-expanded={isFull('routes')}
			onclick={() => unfold('routes')}
		>
			{isFull('routes') ? m.nmNetLess() : m.nmNetMore({ count: n(net.routed.length - LIMIT) })}
		</button>
	{/if}
	<p class="how">{m.nmNetRoutesHow()}</p>
{/if}

{#if net.similar.length}
	<h3>{m.nmNetSimilar()}</h3>
	<ul>
		{#each net.similar as entry (entry.id)}
			<NetworkRow
				{net}
				node={net.byId.get(entry.id)!}
				note={m.nmNetShared({ count: n(entry.shared) })}
			/>
		{/each}
	</ul>
	<p class="how">{m.nmNetSimilarHow()}</p>
{/if}

<style>
	.back {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		place-items: center;
		margin-left: -0.6rem;
		border-radius: 999px;
		color: var(--muted);
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	.back:hover {
		background: var(--accent-soft);
		color: var(--strong);
	}
	h2 {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	h2 a:hover {
		text-decoration: underline;
		text-underline-offset: 0.15em;
	}
	.about {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
		padding: 0.5rem 0.5rem 0;
	}
	.chip {
		display: inline-flex;
		min-height: 1.75rem;
		align-items: center;
		gap: 0.4rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.1rem 0.7rem;
		font-size: 0.78rem;
		font-weight: 600;
		color: var(--ink);
	}
	.dashed {
		border-style: dashed;
		border-color: var(--muted);
	}
	button.chip {
		position: relative;
		transition: border-color 150ms ease;
	}
	button.chip::after {
		content: '';
		position: absolute;
		inset: -0.5rem 0;
	}
	button.chip:hover {
		border-color: var(--accent);
	}
	.dot {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 999px;
		background: var(--c);
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		padding: 0.75rem 0.5rem 0;
	}
	.act {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 1rem;
		font-size: 0.85rem;
		font-weight: 650;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			filter 150ms ease;
	}
	.act:hover {
		border-color: var(--accent);
	}
	.act.main {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	.act.main:hover {
		filter: brightness(1.08);
	}
	.facts {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.5rem;
		padding: 0.85rem 0.5rem 0;
	}
	.facts > div {
		border-radius: 0.7rem;
		background: color-mix(in srgb, var(--bg-2) 60%, transparent);
		padding: 0.5rem 0.65rem;
	}
	dt {
		font-size: 0.75rem;
		color: var(--muted);
	}
	dd {
		font-size: 1.1rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.rated {
		padding: 0.75rem 0.5rem 0;
	}
	h3 {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		padding: 1.1rem 0.5rem 0.25rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--strong);
	}
	h3.in :global(svg) {
		color: var(--nm-in);
	}
	h3.out :global(svg) {
		color: var(--nm-out);
	}
	.count {
		font-weight: 500;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.unfold {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		margin-left: 0.5rem;
		font-size: 0.85rem;
		font-weight: 650;
		color: var(--accent);
	}
	.unfold:hover {
		text-decoration: underline;
	}
	button:focus-visible,
	a:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.how {
		padding: 0.5rem 0.5rem 0;
		font-size: 0.78rem;
		line-height: 1.45;
		color: var(--muted);
	}
</style>
