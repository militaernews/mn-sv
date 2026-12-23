<script lang="ts">
	/** One channel in a list beside the map. Its name opens the channel; the rest of the row
	 *  shows it on the map, and pointing at the row is enough to see where its bubble is. */
	import IconCrosshair from '~icons/lucide/crosshair';
	import { m } from '#lib/paraglide/messages.js';
	import { channelPath } from '#lib/newsmix/links.js';
	import type { NetworkState } from '#lib/newsmix/networkState.svelte.js';
	import type { NetworkNode } from '#lib/newsmix/types.js';
	import ChannelAvatar from './ChannelAvatar.svelte';

	interface Props {
		net: NetworkState;
		node: NetworkNode;
		/** Its number on the map. */
		place?: number;
		/** The figure at the end of the row, written out. */
		value?: string;
		/** A small second line. */
		note?: string;
		/** How far it is from the first in the list, 0 to 1; draws the bar. */
		share?: number;
		/** How much of the bar is solid (forwards), the rest is lighter (mentions). */
		solid?: number;
		tone?: 'accent' | 'in' | 'out';
	}
	let { net, node, place, value, note, share, solid = 1, tone = 'accent' }: Props = $props();

	const leave = () => {
		if (net.over === node.id) net.over = null;
	};
</script>

<li
	class={['row', tone, net.over === node.id && 'over']}
	onpointerenter={(event) => {
		if (event.pointerType === 'mouse') net.over = node.id;
	}}
	onpointerleave={leave}
	onfocusin={() => (net.over = node.id)}
	onfocusout={leave}
>
	<button
		type="button"
		class="cover"
		aria-label="{m.nmNetShowOnMap()}: {node.name}"
		title={m.nmNetShowOnMap()}
		onclick={() => net.pick(node.id, { fly: true })}
	></button>
	{#if place}<span class="number" aria-hidden="true">{place}</span>{/if}
	<ChannelAvatar username={node.username} name={node.name} avatarUrl={node.avatar} size="xs" />
	<span class="who">
		{#if node.tracked}
			<a href={channelPath(node.id, node.username)}>{node.name}</a>
		{:else}
			<!-- Not in the catalogue, so there is no page to open. -->
			<span class="nowhere">{node.name}</span>
		{/if}
		{#if note}<span class="second">{note}</span>{/if}
		{#if share !== undefined}
			<span class="track" aria-hidden="true">
				<span class="done" style:--share={Math.max(0.02, share)} style:--solid={solid}></span>
			</span>
		{/if}
	</span>
	{#if value}<span class="value">{value}</span>{/if}
	<span class="aim"><IconCrosshair class="size-4" aria-hidden="true" /></span>
</li>

<style>
	.row {
		--tone: var(--accent);
		position: relative;
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.6rem;
		border-radius: 0.7rem;
		padding: 0.35rem 0.5rem;
	}
	.row.in {
		--tone: var(--nm-in);
	}
	.row.out {
		--tone: var(--nm-out);
	}
	.over {
		background: var(--accent-soft);
	}
	.cover {
		position: absolute;
		inset: 0;
		border-radius: inherit;
		cursor: pointer;
	}
	.cover:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	.number {
		display: grid;
		width: 1.35rem;
		height: 1.35rem;
		flex: none;
		place-items: center;
		border-radius: 999px;
		background: var(--ink);
		font-size: 0.7rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--card);
		pointer-events: none;
	}
	.row > :global(:not(.cover, .who)) {
		pointer-events: none;
	}
	.who {
		display: grid;
		min-width: 0;
		flex: 1;
		pointer-events: none;
	}
	a,
	.nowhere {
		max-width: max-content;
		overflow: hidden;
		font-size: 0.9rem;
		font-weight: 650;
		line-height: 1.35;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--strong);
	}
	a {
		position: relative;
		overflow: clip;
		overflow-clip-margin: 0.6rem;
		pointer-events: auto;
	}
	/* Taller than its text, so a thumb hits it. */
	a::after {
		content: '';
		position: absolute;
		inset: -0.6rem -0.2rem;
	}
	a:hover {
		text-decoration: underline;
		text-underline-offset: 0.15em;
	}
	a:focus-visible {
		border-radius: 0.25rem;
		outline: 2px solid var(--accent);
	}
	.second {
		overflow: hidden;
		font-size: 0.75rem;
		line-height: 1.35;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--muted);
	}
	.track {
		height: 4px;
		margin-top: 0.25rem;
		overflow: hidden;
		border-radius: 999px;
		background: color-mix(in srgb, var(--muted) 16%, transparent);
	}
	.done {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(
			to right,
			var(--tone) calc(var(--solid) * 100%),
			color-mix(in srgb, var(--tone) 42%, transparent) 0
		);
		transform: scaleX(var(--share));
		transform-origin: left;
	}
	.value {
		flex: none;
		font-size: 0.95rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.aim {
		flex: none;
		color: color-mix(in srgb, var(--muted) 65%, transparent);
		transition: color 150ms ease;
	}
	.over .aim {
		color: var(--accent);
	}
	@media (prefers-reduced-motion: no-preference) {
		.done {
			animation: grow 420ms cubic-bezier(0.2, 0.8, 0.3, 1) backwards;
		}
	}
	@keyframes grow {
		from {
			transform: scaleX(0);
		}
	}
</style>
