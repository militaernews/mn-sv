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

<div class="frame">
	<div class={['wait', busy && 'on']} aria-hidden="true"></div>
	<ol bind:this={list} class={['channels', busy && 'old']} aria-busy={busy}>
		{#each channels as channel, index (channel.channelId)}
			<li
				class="entry"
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
	.frame {
		position: relative;
	}
	.channels {
		overflow: clip;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		transition: opacity 150ms ease;
	}
	.old {
		opacity: 0.6;
	}
	.entry {
		position: relative;
		/* The row adapts to the width of the list, not to the window. */
		container-type: inline-size;
		/* Long lists: the browser skips layout and paint for rows off screen. */
		content-visibility: auto;
		contain-intrinsic-size: auto 72px;
		/* Focus from the keyboard must not end up under the search field. */
		scroll-margin-block: 8rem 6rem;
	}
	.entry + .entry {
		border-top: 1px solid color-mix(in srgb, var(--line) 60%, transparent);
	}
	.wait {
		position: absolute;
		inset: -2px 1rem auto;
		z-index: 1;
		height: 2px;
		overflow: hidden;
		border-radius: 999px;
		visibility: hidden;
	}
	.wait.on {
		visibility: visible;
	}
	.wait::after {
		content: '';
		position: absolute;
		inset: 0;
		width: 40%;
		border-radius: inherit;
		background: var(--accent);
		animation: along 900ms ease-in-out infinite;
	}
	@keyframes along {
		from {
			transform: translateX(-100%);
		}
		to {
			transform: translateX(250%);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.channels {
			transition: none;
		}
		.wait::after {
			width: 100%;
			opacity: 0.5;
			animation: none;
		}
	}
</style>
