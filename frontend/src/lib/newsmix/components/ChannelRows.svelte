<script lang="ts">
	/** Channels one below the other. Sorted by a figure they get a place and a bar, measured
	 *  against the first. A new order moves the rows instead of drawing them again. */
	import { flip } from 'svelte/animate';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade } from 'svelte/transition';
	import { m } from '#lib/paraglide/messages.js';
	import { pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import { figureLabel } from '#lib/newsmix/figures.js';
	import { sortedFigure, type ChannelSort } from '#lib/newsmix/sortChannels.js';
	import type { ChannelSummary } from '#lib/newsmix/types.js';
	import ChannelRow from './ChannelRow.svelte';

	interface Props {
		channels: readonly ChannelSummary[];
		/** The order the channels are in. */
		sort?: ChannelSort | 'relevance';
		/** Why a channel is in the list, in a few words. */
		note?: (channel: ChannelSummary) => string | null;
		/** Search words to mark. */
		marked?: string;
		/** A new list is on its way. */
		busy?: boolean;
		/** J and K step through the rows. For the main list of a page only. */
		keys?: boolean;
	}
	let {
		channels,
		sort = 'relevance',
		note,
		marked = '',
		busy = false,
		keys = false
	}: Props = $props();

	let list = $state<HTMLElement>();
	const moving = $derived(prefersReducedMotion.current ? 0 : 240);

	/** A search or the alphabet has no figure to rank by. */
	const ranked = $derived(sort === 'relevance' || sort === 'name' ? null : sort);
	const most = $derived(
		ranked && channels[0] ? (sortedFigure(ranked, channels[0])?.value ?? null) : null
	);
	function figureOf(channel: ChannelSummary) {
		const figure = ranked && sortedFigure(ranked, channel);
		return figure ? { value: figure.value, label: figureLabel(figure.key) } : null;
	}

	/** Moves the focus along the list; from outside it starts at the top. */
	export function step(by: 1 | -1) {
		const rows = [...(list?.querySelectorAll<HTMLElement>('[data-row]') ?? [])];
		const at = rows.findIndex((row) => row === document.activeElement);
		rows[at < 0 ? 0 : Math.min(rows.length - 1, Math.max(0, at + by))]?.focus();
	}

	$effect(() => {
		if (!keys) return;
		return shortcuts.register([
			{ keys: ['J'], label: m.nmKeyNext },
			{ keys: ['K'], label: m.nmKeyPrevious }
		]);
	});
	function onkeydown(event: KeyboardEvent) {
		const key = keys && pageKey(event);
		if (key !== 'j' && key !== 'k') return;
		event.preventDefault();
		step(key === 'j' ? 1 : -1);
	}
</script>

<svelte:window {onkeydown} />

<div class="relative">
	<div
		class={[
			`absolute -top-0.5 right-4 left-4 z-[1] h-0.5 overflow-hidden rounded-full after:absolute after:inset-0 after:w-2/5 after:rounded-[inherit] after:bg-accent after:content-[''] motion-safe:after:animate-[nm-along_900ms_ease-in-out_infinite] motion-reduce:after:w-full motion-reduce:after:opacity-50 motion-reduce:after:animate-none`,
			busy ? 'visible' : 'invisible'
		]}
		aria-hidden="true"
	></div>
	<ol
		bind:this={list}
		class={[
			'overflow-clip rounded-2xl border border-line bg-card transition-opacity duration-150 ease-[ease] motion-reduce:transition-none',
			busy && 'opacity-60'
		]}
		aria-busy={busy}
	>
		{#each channels as channel, index (channel.channelId)}
			<li
				class="relative @container [content-visibility:auto] [contain-intrinsic-size:auto_72px] [scroll-margin-block:8rem_6rem] [&:not(:first-child)]:border-t [&:not(:first-child)]:border-[color-mix(in_srgb,var(--line)_60%,transparent)]"
				animate:flip={{ duration: moving }}
				in:fade={{ duration: moving && 180, delay: moving && Math.min(index % 40, 12) * 14 }}
			>
				<ChannelRow
					{channel}
					metric={figureOf(channel)}
					{most}
					place={ranked ? index + 1 : undefined}
					{marked}
					note={note?.(channel)}
				/>
			</li>
		{/each}
	</ol>
</div>

<style>
	@keyframes -global-nm-along {
		from {
			transform: translateX(-100%);
		}
		to {
			transform: translateX(250%);
		}
	}
</style>
