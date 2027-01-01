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
	class={[
		'relative flex min-h-11 items-center gap-[0.6rem] rounded-[0.7rem] px-2 py-[0.35rem] [&>*]:pointer-events-none',
		tone === 'in'
			? '[--tone:var(--nm-in)]'
			: tone === 'out'
				? '[--tone:var(--nm-out)]'
				: '[--tone:var(--accent)]',
		net.over === node.id && 'bg-accent-soft'
	]}
	onpointerenter={(event) => {
		if (event.pointerType === 'mouse') net.over = node.id;
	}}
	onpointerleave={leave}
	onfocusin={() => (net.over = node.id)}
	onfocusout={leave}
>
	<button
		type="button"
		class="pointer-events-auto absolute inset-0 cursor-pointer rounded-[inherit] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]"
		aria-label="{m.nmNetShowOnMap()}: {node.name}"
		title={m.nmNetShowOnMap()}
		onclick={() => net.pick(node.id, { fly: true })}
	></button>
	{#if place}
		<span
			class="grid size-[1.35rem] flex-none place-items-center rounded-full bg-ink text-[0.7rem] font-extrabold tabular-nums text-card"
			aria-hidden="true">{place}</span
		>
	{/if}
	<ChannelAvatar username={node.username} name={node.name} avatarUrl={node.avatar} size="xs" />
	<span class="grid min-w-0 flex-1">
		{#if node.tracked}
			<a
				class="pointer-events-auto relative max-w-max overflow-clip text-ellipsis whitespace-nowrap text-[0.9rem] leading-[1.35] font-[650] text-strong [overflow-clip-margin:0.6rem] hover:underline hover:underline-offset-[0.15em] focus-visible:rounded focus-visible:outline-2 focus-visible:outline-accent after:absolute after:inset-x-[-0.2rem] after:inset-y-[-0.6rem] after:content-['']"
				href={channelPath(node.id, node.username)}>{node.name}</a
			>
		{:else}
			<!-- Not in the catalogue, so there is no page to open. -->
			<span
				class="max-w-max overflow-hidden text-ellipsis whitespace-nowrap text-[0.9rem] leading-[1.35] font-[650] text-strong"
				>{node.name}</span
			>
		{/if}
		{#if note}
			<span
				class="overflow-hidden text-ellipsis whitespace-nowrap text-xs leading-[1.35] text-muted"
				>{note}</span
			>
		{/if}
		{#if share !== undefined}
			<span
				class="mt-1 h-1 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--muted)_16%,transparent)]"
				aria-hidden="true"
			>
				<span
					class="block h-full origin-left rounded-[inherit] bg-[linear-gradient(to_right,var(--tone)_calc(var(--solid)*100%),color-mix(in_srgb,var(--tone)_42%,transparent)_0)] [transform:scaleX(var(--share))] motion-safe:animate-[nm-row-grow_420ms_cubic-bezier(0.2,0.8,0.3,1)_backwards]"
					style:--share={Math.max(0.02, share)}
					style:--solid={solid}
				></span>
			</span>
		{/if}
	</span>
	{#if value}
		<span class="flex-none text-[0.95rem] font-extrabold tabular-nums text-strong">{value}</span>
	{/if}
	<span
		class="flex-none transition-colors motion-reduce:transition-none {net.over === node.id
			? 'text-accent'
			: 'text-[color-mix(in_srgb,var(--muted)_65%,transparent)]'}"
	>
		<IconCrosshair class="size-4" aria-hidden="true" />
	</span>
</li>

<style>
	@keyframes -global-nm-row-grow {
		from {
			transform: scaleX(0);
		}
	}
</style>
