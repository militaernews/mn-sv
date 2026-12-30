<script lang="ts">
	/** One channel in a list: who it is, where it is from, and the figure the list is sorted by
	 *  with a bar that shows how far it is from the first. While channels are picked for a
	 *  comparison the whole row is a switch instead of a link. */
	import IconCheck from '~icons/lucide/check';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { highlightWords } from '#lib/highlight.js';
	import { formatDateUtc } from '#lib/date.js';
	import { categoryLabel, isCategory } from '#lib/newsmix/analysis.js';
	import { compact, full } from '#lib/newsmix/format.js';
	import { languageLabel } from '#lib/newsmix/languages.js';
	import { displayName } from '#lib/newsmix/names.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import { pair } from '#lib/newsmix/stores/pair.svelte.js';
	import type { ChannelSummary } from '#lib/newsmix/types.js';
	import ChannelAvatar from './ChannelAvatar.svelte';
	import FavoriteButton from './FavoriteButton.svelte';
	import OfficialBadge from './OfficialBadge.svelte';

	interface Props {
		channel: ChannelSummary;
		/** The figure to show, usually the one the list is sorted by; the audience by default. */
		metric?: { value: number | null; label: string } | null;
		/** The largest value of that figure in the list; draws the bar. */
		most?: number | null;
		/** Place in the list, starting at 1. */
		place?: number;
		/** Search words to mark in the name and handle. */
		marked?: string;
		/** Why the channel is in this list, in a few words. */
		note?: string | null;
	}
	let { channel, metric = null, most = null, place, marked = '', note = null }: Props = $props();

	const locale = $derived(localeState.value);
	const flag = $derived(regionFlag(channel.region));
	const region = $derived(regionName(channel.region, locale));
	const kind = $derived(isCategory(channel.category) ? categoryLabel(channel.category) : null);
	// Channels named in another script get a readable Latin label.
	const label = $derived(displayName(channel.name, channel.username, channel.language));
	const figure = $derived(metric ?? { value: channel.subscribers, label: m.nmFigureSubscribers() });
	const share = $derived(
		most && figure.value ? Math.max(0.01, Math.min(1, figure.value / most)) : 0
	);
	const chosen = $derived(pair.on && pair.has(channel.channelId));
	/** The search found the channel by its handle only: show what matched. */
	const byHandle = $derived(
		Boolean(marked && channel.username) &&
			!highlightWords(label, marked).some((part) => part.hit) &&
			highlightWords(channel.username ?? '', marked).some((part) => part.hit)
	);
</script>

{#snippet words(text: string)}
	{#each highlightWords(text, marked) as part, i (i)}
		{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}
	{/each}
{/snippet}

<svelte:element
	this={pair.on ? 'button' : 'a'}
	class={['line', chosen && 'chosen']}
	href={pair.on ? undefined : `/newsmix/channel/${channel.channelId}`}
	type={pair.on ? 'button' : undefined}
	aria-pressed={pair.on ? chosen : undefined}
	data-row
	role={pair.on ? 'button' : undefined}
	onclick={() => pair.on && pair.toggle(channel)}
>
	{#if place}<span class="place" aria-hidden="true">{place}</span>{/if}
	<ChannelAvatar
		name={label}
		username={channel.username}
		avatarUrl={channel.avatar}
		size="md"
		transitionId={channel.channelId}
	/>
	<span class="who">
		<span class="name">
			<span class="truncate" title={label === channel.name ? undefined : channel.name}
				>{@render words(label)}</span
			>
			{#if channel.official}<OfficialBadge size="xs" />{/if}
		</span>
		<span class="about">
			{#if note}<span class="bit note">{note}</span>{/if}
			{#if byHandle && channel.username}<span class="bit">@{@render words(channel.username)}</span
				>{/if}
			{#if channel.region}
				<span class="bit place-name" title={region}>
					{#if flag}<span aria-hidden="true">{flag}</span>{/if}
					<span class={flag && 'max-sm:sr-only'}>{region}</span>
				</span>
			{/if}
			{#if figure.value != null}
				<span class="bit short">{compact(figure.value, locale)} {figure.label}</span>
			{/if}
			{#if kind}<span class="bit">{kind}</span>{/if}
			{#if channel.language}<span class="bit wide">{languageLabel(channel.language, locale)}</span
				>{/if}
			{#if channel.quietSince}
				<span class="bit quiet wide"
					>{m.nmQuietSince({ date: formatDateUtc(channel.quietSince * 1000) })}</span
				>
			{/if}
		</span>
	</span>
	<span class="figure">
		{#if figure.value == null}
			<span class="unit" title={figure.label}>{m.nmVersusNone()}</span>
		{:else}
			<span class="value" title={full(figure.value, locale)}>
				{compact(figure.value, locale)}
				<span class="unit">{figure.label}</span>
			</span>
		{/if}
	</span>
	{#if most}<span class="bar" style:--share={share} aria-hidden="true"></span>{/if}
</svelte:element>
{#if pair.on}
	<span class={['tick', chosen && 'on']} aria-hidden="true">
		{#if chosen}<IconCheck class="size-4" />{/if}
	</span>
{:else}
	<span class="heart"><FavoriteButton channelId={channel.channelId} name={label} /></span>
{/if}

<style>
	.line {
		position: relative;
		display: flex;
		width: 100%;
		min-height: 4.5rem;
		align-items: center;
		gap: 0.75rem;
		border-radius: inherit;
		padding: 0.7rem 3.6rem 0.8rem 0.75rem;
		text-align: left;
		transition: background-color 150ms ease;
	}
	.line:hover {
		background: color-mix(in srgb, var(--accent) 7%, transparent);
	}
	.line:active {
		background: color-mix(in srgb, var(--accent) 12%, transparent);
	}
	.line:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -3px;
	}
	.chosen {
		background: var(--accent-soft);
	}
	.place {
		display: none;
		width: 1.9rem;
		flex: none;
		font-size: 0.8rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		text-align: right;
		color: var(--muted);
	}
	.who {
		display: grid;
		min-width: 0;
		flex: 1;
		gap: 0.15rem;
	}
	.name {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.35rem;
		font-weight: 700;
		line-height: 1.3;
		color: var(--strong);
	}
	.about {
		display: flex;
		min-width: 0;
		overflow: hidden;
		font-size: 0.85rem;
		line-height: 1.35;
		white-space: nowrap;
		color: var(--muted);
	}
	.bit {
		flex: none;
	}
	/* The last item that is actually shown takes the ellipsis. A hidden `.wide` item at the
	   end of the line would otherwise win `:last-of-type` and leave the visible text clipped. */
	@container (width < 34rem) {
		.bit:not(.wide):not(:has(~ .bit:not(.wide))) {
			min-width: 0;
			flex: 0 1 auto;
			overflow: hidden;
			text-overflow: ellipsis;
		}
	}
	.bit + .bit::before {
		content: '·';
		margin-inline: 0.4rem;
	}
	.wide {
		display: none;
	}
	.note {
		font-weight: 600;
		color: var(--accent);
	}
	.quiet {
		color: color-mix(in srgb, #d28e05 70%, var(--ink));
	}
	mark {
		border-radius: 0.2rem;
		background: color-mix(in srgb, var(--accent) 28%, transparent);
		color: inherit;
	}
	.figure {
		display: none;
	}
	/* How far this channel is from the first: under the text on phones, under its figure else. */
	.bar {
		position: absolute;
		right: 3.75rem;
		bottom: 0.45rem;
		left: 4.5rem;
		height: 3px;
		overflow: hidden;
		border-radius: 999px;
		background: color-mix(in srgb, var(--muted) 16%, transparent);
	}
	.bar::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
		background: var(--accent);
		transform: scaleX(var(--share));
		transform-origin: left;
		transition: transform 300ms cubic-bezier(0.2, 0.8, 0.3, 1);
	}
	.heart,
	.tick {
		position: absolute;
		top: 50%;
		right: 0.5rem;
		translate: 0 -50%;
	}
	.tick {
		display: grid;
		width: 1.75rem;
		height: 1.75rem;
		place-items: center;
		margin-right: 0.5rem;
		border: 2px solid var(--line);
		border-radius: 999px;
		color: var(--accent-ink);
		pointer-events: none;
		transition:
			background-color 150ms ease,
			border-color 150ms ease;
	}
	.tick.on {
		border-color: var(--accent);
		background: var(--accent);
	}
	/* The list decides, not the window: beside the filters it is narrower than the page. */
	@container (width >= 34rem) {
		.line {
			padding-right: 3.9rem;
		}
		.place {
			display: block;
		}
		.wide {
			display: inline;
		}
		.short {
			display: none;
		}
		.bit:not(:has(~ .bit)) {
			min-width: 0;
			flex: 0 1 auto;
			overflow: hidden;
			text-overflow: ellipsis;
		}
		.figure {
			display: grid;
			width: 8.5rem;
			flex: none;
			padding-bottom: 0.5rem;
			text-align: right;
		}
		.value {
			display: flex;
			align-items: baseline;
			justify-content: flex-end;
			gap: 0.35rem;
			font-size: 1rem;
			font-weight: 800;
			font-variant-numeric: tabular-nums;
			white-space: nowrap;
			color: var(--strong);
		}
		.unit {
			font-size: 0.75rem;
			font-weight: 500;
			color: var(--muted);
		}
		.bar {
			right: 3.9rem;
			bottom: 1.15rem;
			left: auto;
			width: 8.5rem;
			height: 4px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.line,
		.bar::after,
		.tick {
			transition: none;
		}
	}
</style>
