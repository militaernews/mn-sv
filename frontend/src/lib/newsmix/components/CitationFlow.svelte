<script lang="ts">
	/** Who cites a channel and whom it cites. Everything runs from left to right: the channels
	 *  citing it, the channel itself, the channels it cites. A narrow screen shows one side at
	 *  a time. */
	import IconArrowDownLeft from '~icons/lucide/arrow-down-left';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import IconBoth from '~icons/lucide/arrow-left-right';
	import IconNetwork from '~icons/lucide/network';
	import FilterChips from '#lib/FilterChips.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import ChannelAvatar from './ChannelAvatar.svelte';

	interface Link {
		channelId: number;
		name: string;
		username: string | null;
		citations: number;
		avatar: string | null;
		/** The two cite each other. */
		mutual: boolean;
	}
	interface Props {
		channel: { channelId: number; username: string | null; avatar: string | null };
		name: string;
		incoming: Link[];
		outgoing: Link[];
		/** Over every link, not only the ones listed. */
		totals: {
			incoming: number;
			outgoing: number;
			citingChannels: number;
			citedChannels: number;
			mutual: number;
		};
	}
	let { channel, name, incoming, outgoing, totals }: Props = $props();

	const locale = $derived(localeState.value);
	type Side = 'in' | 'out';
	let side = $state<Side | null>(null);
	/** The side a narrow screen shows. */
	const open = $derived(side ?? (incoming.length || !outgoing.length ? 'in' : 'out'));

	const sides = $derived([
		{
			id: 'in' as const,
			title: m.nmCitedBy(),
			empty: m.nmCitedByEmpty(),
			links: incoming,
			channels: totals.citingChannels,
			sum: totals.incoming,
			icon: IconArrowDownLeft
		},
		{
			id: 'out' as const,
			title: m.nmCites(),
			empty: m.nmCitesEmpty(),
			links: outgoing,
			channels: totals.citedChannels,
			sum: totals.outgoing,
			icon: IconArrowUpRight
		}
	]);
	// One scale for both sides, so a width means the same everywhere.
	const most = $derived(Math.max(1, ...[...incoming, ...outgoing].map((link) => link.citations)));

	/** A channel that nearly all citations come from says more than their number. */
	const main = $derived.by(() => {
		const first = incoming[0];
		if (!first || totals.citingChannels < 2) return null;
		const percent = Math.round((first.citations / totals.incoming) * 100);
		return percent >= 40 ? { name: first.name, percent } : null;
	});

	let map = $state<HTMLElement>();
	let hot = $state<string | null>(null);
	let wires = $state<{ id: string; side: Side; count: number; d: string }[]>([]);

	/** The wires follow the rows as they were laid out. */
	function measure(host: HTMLElement) {
		const hub = host.querySelector<HTMLElement>('[data-hub]')?.getBoundingClientRect();
		const box = host.getBoundingClientRect();
		if (!hub || !box.width) return;
		const next: typeof wires = [];
		for (const row of host.querySelectorAll<HTMLElement>('[data-wire]')) {
			const place = row.getBoundingClientRect();
			// Hidden, or all on top of each other: nothing to connect.
			if (!place.width || place.right > hub.left === place.left < hub.right) continue;
			const id = row.dataset.wire ?? '';
			const from = id.startsWith('in');
			const x = (from ? place.right : place.left) - box.left;
			const y = place.top + place.height / 2 - box.top;
			const hx = (from ? hub.left : hub.right) - box.left;
			const hy = hub.top + hub.height / 2 - box.top;
			const bend = (x + hx) / 2;
			next.push({
				id,
				side: from ? 'in' : 'out',
				count: Number(row.dataset.count),
				// Drawn the way the citation runs, so the dashes travel with it.
				d: from
					? `M${x},${y} C${bend},${y} ${bend},${hy} ${hx},${hy}`
					: `M${hx},${hy} C${bend},${hy} ${bend},${y} ${x},${y}`
			});
		}
		wires = next;
	}
	$effect(() => {
		const host = map;
		if (!host) return;
		void incoming;
		void outgoing;
		const observer = new ResizeObserver(() => measure(host));
		observer.observe(host);
		return () => observer.disconnect();
	});
	const thick = (count: number) => 1.5 + 5.5 * Math.sqrt(count / most);

	const network = $derived(
		`/newsmix/network?channel=${channel.username ? `@${channel.username}` : channel.channelId}`
	);
</script>

<section class="mn-panel nm-panel flow" aria-labelledby="nm-citations">
	<div class="nm-panel-head">
		<h2 id="nm-citations">{m.nmCitationsTitle()}</h2>
		<a class="mn-pill is-small" href={network}>
			<IconNetwork class="size-4" aria-hidden="true" />{m.nmFlowNetwork()}
		</a>
	</div>
	<p class="nm-panel-note">{m.nmCitationsText()}</p>

	{#if totals.incoming + totals.outgoing > 0}
		<div class="balance" aria-hidden="true">
			{#each sides as part (part.id)}
				{#if part.sum}<span class={[part.id]} style:flex-grow={part.sum}></span>{/if}
			{/each}
		</div>
		<ul class="said">
			<li>
				<i class="in" aria-hidden="true"></i>
				{m.nmFlowIn({
					count: full(totals.incoming, locale),
					channels: full(totals.citingChannels, locale)
				})}
			</li>
			<li>
				<i class="out" aria-hidden="true"></i>
				{m.nmFlowOut({
					count: full(totals.outgoing, locale),
					channels: full(totals.citedChannels, locale)
				})}
			</li>
			{#if totals.mutual}
				<li>
					<IconBoth class="size-3.5" aria-hidden="true" />
					{m.nmFlowMutual({ count: full(totals.mutual, locale) })}
				</li>
			{/if}
		</ul>
		{#if main}<p class="main">{m.nmFlowMain(main)}</p>{/if}
	{/if}

	<div class="switch-side">
		<FilterChips
			label={m.nmCitationsTitle()}
			options={sides.map(({ id, title, channels }) => ({ id, label: title, count: channels }))}
			small
			bind:value={() => open, (value) => (side = value)}
		/>
	</div>

	<div class="map" bind:this={map}>
		<svg aria-hidden="true">
			{#each wires as wire (wire.id)}
				<path
					class={[wire.side, hot && (hot === wire.id ? 'is-hot' : 'is-cold')]}
					d={wire.d}
					stroke-width={thick(wire.count)}
				/>
			{/each}
		</svg>
		{#each sides as part (part.id)}
			{const Icon = $derived(part.icon)}
			<div class={['side', part.id, open !== part.id && 'is-other']}>
				<h3><Icon class="size-4" aria-hidden="true" />{part.title}</h3>
				{#if part.links.length}
					<ol>
						{#each part.links as link (link.channelId)}
							{const id = $derived(`${part.id}-${link.channelId}`)}
							<li>
								<a
									href="/newsmix/channel/{link.channelId}"
									data-wire={id}
									data-count={link.citations}
									class={[hot && hot !== id && 'is-cold']}
									onpointerenter={() => (hot = id)}
									onpointerleave={() => (hot = null)}
									onfocus={() => (hot = id)}
									onblur={() => (hot = null)}
								>
									<ChannelAvatar
										name={link.name}
										username={link.username}
										avatarUrl={link.avatar}
										size="xs"
									/>
									<span class="name">{link.name}</span>
									{#if link.mutual}
										<IconBoth class="size-3.5 shrink-0" aria-hidden="true" />
										<span class="sr-only">{m.nmFlowEach()}</span>
									{/if}
									<b>{full(link.citations, locale)}</b>
									<i style:width="{(link.citations / most) * 100}%" aria-hidden="true"></i>
								</a>
							</li>
						{/each}
					</ol>
					{#if part.channels > part.links.length}
						<a class="more" href={network}>
							{m.nmFlowMore({ count: full(part.channels - part.links.length, locale) })}
						</a>
					{/if}
				{:else}
					<p class="none">{part.empty}</p>
				{/if}
			</div>
			{#if part.id === 'in'}
				<div class="hub">
					<span data-hub>
						<ChannelAvatar
							{name}
							username={channel.username}
							avatarUrl={channel.avatar}
							size="lg"
						/>
					</span>
					<b>{name}</b>
				</div>
			{/if}
		{/each}
	</div>
</section>

<style>
	.flow {
		container-type: inline-size;
	}
	.balance {
		display: flex;
		height: 0.7rem;
		gap: 2px;
		margin-top: 0.9rem;
		overflow: hidden;
		border-radius: 999px;
	}
	.balance span {
		min-width: 4px;
		flex-basis: 0;
	}
	.balance .in,
	.said .in {
		background: var(--nm-in);
	}
	.balance .out,
	.said .out {
		background: var(--nm-out);
	}
	.said {
		display: flex;
		flex-wrap: wrap;
		gap: 0.15rem 1.25rem;
		margin-top: 0.5rem;
		font-size: 0.875rem;
	}
	.said li {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
	}
	.said i {
		width: 0.7rem;
		height: 0.7rem;
		flex: none;
		border-radius: 0.2rem;
	}
	.main {
		margin-top: 0.5rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
	}
	.switch-side {
		margin-top: 0.8rem;
	}
	.map {
		position: relative;
		margin-top: 0.7rem;
	}
	.map > svg {
		position: absolute;
		inset: 0;
		display: none;
		width: 100%;
		height: 100%;
		overflow: visible;
		pointer-events: none;
	}
	path {
		fill: none;
		stroke: var(--nm-in);
		stroke-linecap: round;
		stroke-dasharray: 9 8;
		stroke-opacity: 0.5;
		transition: stroke-opacity 150ms ease;
	}
	path.out {
		stroke: var(--nm-out);
	}
	path.is-hot {
		stroke-opacity: 1;
	}
	path.is-cold {
		stroke-opacity: 0.12;
	}
	.side {
		position: relative;
		min-width: 0;
	}
	.side.is-other,
	.side h3,
	.hub {
		display: none;
	}
	h3 {
		align-items: center;
		gap: 0.4rem;
		margin-bottom: 0.4rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--muted);
	}
	.in h3 :global(svg) {
		color: var(--nm-in);
	}
	.out h3 :global(svg) {
		color: var(--nm-out);
	}
	ol {
		display: grid;
		gap: 0.3rem;
	}
	.side ol a {
		position: relative;
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.6rem;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: var(--card);
		padding-inline: 0.55rem 0.8rem;
		font-size: 0.9rem;
		color: var(--muted);
		transition:
			opacity 150ms ease,
			border-color 150ms ease;
	}
	.side ol a:hover {
		border-color: var(--accent);
	}
	.side ol a.is-cold {
		opacity: 0.45;
	}
	.name {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 600;
		color: var(--strong);
	}
	.side b {
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.side ol i {
		position: absolute;
		bottom: 0;
		left: 0;
		height: 0.18rem;
		background: var(--nm-in);
	}
	.side.out ol i {
		background: var(--nm-out);
	}
	.more {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.none {
		border: 1px dashed var(--line);
		border-radius: 0.8rem;
		background: var(--card);
		padding: 1rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	@container (width >= 44rem) {
		.switch-side {
			display: none;
		}
		.map {
			display: grid;
			grid-template-columns: minmax(0, 1fr) minmax(9rem, 13rem) minmax(0, 1fr);
			align-items: center;
			margin-top: 1.1rem;
		}
		.map > svg,
		.side.is-other {
			display: block;
		}
		.side h3 {
			display: flex;
		}
		.hub {
			position: relative;
			display: grid;
			justify-items: center;
			gap: 0.4rem;
			text-align: center;
		}
		.hub > span {
			border-radius: 999px;
			box-shadow: 0 0 0 5px var(--card);
		}
		.hub b {
			max-width: 9rem;
			border-radius: 0.5rem;
			background: var(--card);
			padding-inline: 0.3rem;
			overflow-wrap: anywhere;
			font-size: 0.875rem;
			line-height: 1.25;
			color: var(--strong);
		}
	}
	/* The dashes travel for a while, then the picture rests. A look at one wire wakes it. */
	@media (prefers-reduced-motion: no-preference) {
		path {
			animation: travel 0.8s linear 8;
		}
		path.is-hot {
			animation: hurry 0.6s linear infinite;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		path,
		.side ol a {
			transition: none;
		}
	}
	@keyframes travel {
		from {
			stroke-dashoffset: 17;
		}
	}
	@keyframes hurry {
		from {
			stroke-dashoffset: 17;
		}
	}
</style>
