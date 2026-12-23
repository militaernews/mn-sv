<script lang="ts">
	/** How two channels are connected: citations in both directions, how much their audiences of
	 *  citing channels overlap, and who cites both. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { displayName } from '#lib/newsmix/names.js';
	import type { ChannelSummary } from '#lib/newsmix/types.js';
	import ChannelAvatar from './ChannelAvatar.svelte';

	interface Props {
		a: ChannelSummary;
		b: ChannelSummary;
		links: {
			aCitesB: number;
			bCitesA: number;
			onlyA: number;
			both: number;
			onlyB: number;
			shared: { channel: ChannelSummary; citations: number }[];
		};
	}
	let { a, b, links }: Props = $props();

	const locale = $derived(localeState.value);
	const nameOf = (channel: ChannelSummary) =>
		displayName(channel.name, channel.username, channel.language);
	const names = $derived({ a: nameOf(a), b: nameOf(b) });

	const most = $derived(Math.max(links.aCitesB, links.bCitesA));
	/** Both ways, the first channel's citations above. */
	const ways = $derived([
		{ side: 'a', from: names.a, to: names.b, count: links.aCitesB },
		{ side: 'b', from: names.b, to: names.a, count: links.bCitesA }
	]);
	/** Citations are spread unevenly, so the square root keeps the thin way visible. */
	const width = (count: number) => (count ? 3 + 7 * Math.sqrt(count / most) : 1);

	const parts = $derived(
		[
			{ id: 'a', label: m.nmVersusOnly({ name: names.a }), count: links.onlyA },
			{ id: 'both', label: m.nmVersusBoth(), count: links.both },
			{ id: 'b', label: m.nmVersusOnly({ name: names.b }), count: links.onlyB }
		].filter((part) => part.count > 0)
	);
</script>

<section class="links" aria-labelledby="nm-versus-links">
	<h2 id="nm-versus-links">{m.nmVersusLinks()}</h2>
	<div class="between">
		<ChannelAvatar name={names.a} username={a.username} avatarUrl={a.avatar} size="md" />
		<ul>
			{#each ways as way (way.side)}
				<li
					class={['way', way.side, !way.count && 'none']}
					style:--thick="{width(way.count)}px"
					aria-label={m.nmVersusCites({
						from: way.from,
						to: way.to,
						count: full(way.count, locale)
					})}
				>
					<span class="wire" aria-hidden="true"><i></i></span>
					<b aria-hidden="true">{full(way.count, locale)}</b>
				</li>
			{/each}
		</ul>
		<ChannelAvatar name={names.b} username={b.username} avatarUrl={b.avatar} size="md" />
	</div>
	{#if !most}<p class="note">{m.nmVersusNoLink()}</p>{/if}

	{#if parts.length}
		<h3>{m.nmVersusAudience()}</h3>
		<div class="overlap" aria-hidden="true">
			{#each parts as part (part.id)}
				<span class={[part.id]} style:flex-grow={part.count}></span>
			{/each}
		</div>
		<ul class="key">
			{#each parts as part (part.id)}
				<li>
					<span class={['dot', part.id]} aria-hidden="true"></span>
					{part.label} <b>{full(part.count, locale)}</b>
				</li>
			{/each}
		</ul>
	{/if}

	{#if links.shared.length}
		<h3>{m.nmVersusShared()}</h3>
		<ul class="shared">
			{#each links.shared as { channel, citations } (channel.channelId)}
				<li>
					<a href="/newsmix/channel/{channel.channelId}">
						<ChannelAvatar
							name={nameOf(channel)}
							username={channel.username}
							avatarUrl={channel.avatar}
							size="xs"
						/>
						<span>{nameOf(channel)}</span>
						<small>{full(citations, locale)}×</small>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.links {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 1.1rem 1rem;
	}
	h2 {
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	h3 {
		margin: 1.25rem 0 0.5rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	.between {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.75rem;
		margin-top: 0.9rem;
	}
	.between ul {
		display: grid;
		gap: 0.35rem;
	}
	.way {
		position: relative;
		display: flex;
		height: 1.9rem;
		align-items: center;
		justify-content: center;
		--tone: var(--nm-c1);
	}
	.way.b {
		--tone: var(--nm-c2);
	}
	.way b {
		position: relative;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0.05rem 0.6rem;
		font-size: 0.875rem;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.wire {
		position: absolute;
		top: calc(50% - var(--thick) / 2);
		right: 0.55rem;
		left: 0;
		height: var(--thick);
		overflow: hidden;
	}
	.b .wire {
		right: 0;
		left: 0.55rem;
	}
	/* The arrow head says where the citation points. */
	.way::after {
		content: '';
		position: absolute;
		top: calc(50% - 0.45rem);
		right: 0;
		border: 0.45rem solid transparent;
		border-right-width: 0;
		border-left-color: var(--tone);
	}
	.way.b::after {
		right: auto;
		left: 0;
		transform: scaleX(-1);
	}
	.wire i {
		position: absolute;
		inset: 0 -18px;
		background: repeating-linear-gradient(90deg, var(--tone) 0 12px, transparent 12px 18px);
	}
	.way.none {
		--tone: var(--line);
	}
	.way.none b {
		color: var(--muted);
	}
	.note {
		margin-top: 0.5rem;
		font-size: 0.875rem;
		text-align: center;
		color: var(--muted);
	}

	.overlap {
		display: flex;
		height: 0.9rem;
		gap: 2px;
		overflow: hidden;
		border-radius: 0.3rem;
	}
	.overlap span {
		min-width: 4px;
		flex-basis: 0;
	}
	.a {
		background: var(--nm-c1);
	}
	.b {
		background: var(--nm-c2);
	}
	.way.a,
	.way.b {
		background: none;
	}
	.both {
		background: repeating-linear-gradient(-45deg, var(--nm-c1) 0 5px, var(--nm-c2) 5px 10px);
	}
	.key {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1rem;
		margin-top: 0.55rem;
		font-size: 0.85rem;
	}
	.key li {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	.key b {
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.dot {
		width: 0.7rem;
		height: 0.7rem;
		flex: none;
		border-radius: 0.2rem;
	}
	.shared {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.shared li {
		max-width: 100%;
	}
	.shared a {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.2rem 0.8rem 0.2rem 0.4rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.shared a:hover {
		border-color: var(--accent);
	}
	.shared a > span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.shared small {
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}

	/* A few dashes travel along, then the picture rests. */
	@media (prefers-reduced-motion: no-preference) {
		.way:not(.none) .wire i {
			animation: travel 0.7s linear 9;
		}
		.way.b .wire i {
			animation-direction: reverse;
		}
	}
	@keyframes travel {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(18px);
		}
	}
	@media (width >= 48rem) {
		.links {
			padding: 1.35rem 1.5rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.shared a {
			transition: none;
		}
	}
</style>
