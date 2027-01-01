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
		{#if part.hit}<mark
				class="rounded-[0.2rem] bg-[color-mix(in_srgb,var(--accent)_28%,transparent)] text-inherit"
				>{part.text}</mark
			>{:else}{part.text}{/if}
	{/each}
{/snippet}

<svelte:element
	this={pair.on ? 'button' : 'a'}
	class={[
		'relative flex w-full min-h-[4.5rem] items-center gap-3 rounded-[inherit] pt-[0.7rem] pr-[3.6rem] pb-[0.8rem] pl-3 text-left transition-[background-color] duration-150 ease-[ease] hover:bg-[color-mix(in_srgb,var(--accent)_7%,transparent)] active:bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-accent motion-reduce:transition-none @min-[34rem]:pr-[3.9rem]',
		chosen && 'bg-accent-soft'
	]}
	href={pair.on ? undefined : `/newsmix/channel/${channel.channelId}`}
	type={pair.on ? 'button' : undefined}
	aria-pressed={pair.on ? chosen : undefined}
	data-row
	role={pair.on ? 'button' : undefined}
	onclick={() => pair.on && pair.toggle(channel)}
>
	{#if place}<span
			class="hidden w-[1.9rem] flex-none text-right text-[0.8rem] font-bold tabular-nums text-muted @min-[34rem]:block"
			aria-hidden="true">{place}</span
		>{/if}
	<ChannelAvatar
		name={label}
		username={channel.username}
		avatarUrl={channel.avatar}
		size="md"
		transitionId={channel.channelId}
	/>
	<span class="grid min-w-0 flex-1 gap-[0.15rem]">
		<span class="flex min-w-0 items-center gap-[0.35rem] font-bold leading-[1.3] text-strong">
			<span class="truncate" title={label === channel.name ? undefined : channel.name}
				>{@render words(label)}</span
			>
			{#if channel.official}<OfficialBadge size="xs" />{/if}
		</span>
		<span
			class="flex min-w-0 overflow-hidden text-[0.85rem] leading-[1.35] whitespace-nowrap text-muted [&>span+span]:before:mx-[0.4rem] [&>span+span]:before:content-['·'] @max-[34rem]:[&>span:not([data-wide]):not(:has(~span:not([data-wide])))]:min-w-0 @max-[34rem]:[&>span:not([data-wide]):not(:has(~span:not([data-wide])))]:flex-[0_1_auto] @max-[34rem]:[&>span:not([data-wide]):not(:has(~span:not([data-wide])))]:overflow-hidden @max-[34rem]:[&>span:not([data-wide]):not(:has(~span:not([data-wide])))]:text-ellipsis @min-[34rem]:[&>span:not(:has(~span))]:min-w-0 @min-[34rem]:[&>span:not(:has(~span))]:flex-[0_1_auto] @min-[34rem]:[&>span:not(:has(~span))]:overflow-hidden @min-[34rem]:[&>span:not(:has(~span))]:text-ellipsis"
		>
			{#if note}<span class="flex-none font-semibold text-accent">{note}</span>{/if}
			{#if byHandle && channel.username}<span class="flex-none"
					>@{@render words(channel.username)}</span
				>{/if}
			{#if channel.region}
				<span class="flex-none" title={region}>
					{#if flag}<span aria-hidden="true">{flag}</span>{/if}
					<span class={flag && 'max-sm:sr-only'}>{region}</span>
				</span>
			{/if}
			{#if figure.value != null}
				<span class="flex-none @min-[34rem]:hidden"
					>{compact(figure.value, locale)} {figure.label}</span
				>
			{/if}
			{#if kind}<span class="flex-none">{kind}</span>{/if}
			{#if channel.language}<span data-wide class="hidden flex-none @min-[34rem]:inline"
					>{languageLabel(channel.language, locale)}</span
				>{/if}
			{#if channel.quietSince}
				<span
					data-wide
					class="hidden flex-none text-[color-mix(in_srgb,#d28e05_70%,var(--ink))] @min-[34rem]:inline"
					>{m.nmQuietSince({ date: formatDateUtc(channel.quietSince * 1000) })}</span
				>
			{/if}
		</span>
	</span>
	<span
		class="hidden @min-[34rem]:grid @min-[34rem]:w-[8.5rem] @min-[34rem]:flex-none @min-[34rem]:pb-2 @min-[34rem]:text-right"
	>
		{#if figure.value == null}
			<span class="text-[0.75rem] font-medium text-muted" title={figure.label}
				>{m.nmVersusNone()}</span
			>
		{:else}
			<span
				class="flex items-baseline justify-end gap-[0.35rem] text-[1rem] font-extrabold tabular-nums whitespace-nowrap text-strong"
				title={full(figure.value, locale)}
			>
				{compact(figure.value, locale)}
				<span class="text-[0.75rem] font-medium text-muted">{figure.label}</span>
			</span>
		{/if}
	</span>
	{#if most}<span
			class="absolute right-[3.75rem] bottom-[0.45rem] left-[4.5rem] h-[3px] overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--muted)_16%,transparent)] after:absolute after:inset-0 after:rounded-[inherit] after:bg-accent after:origin-left after:scale-x-[var(--share)] after:transition-transform after:duration-300 after:ease-[cubic-bezier(0.2,0.8,0.3,1)] after:content-[''] motion-reduce:after:transition-none @min-[34rem]:right-[3.9rem] @min-[34rem]:bottom-[1.15rem] @min-[34rem]:left-auto @min-[34rem]:h-1 @min-[34rem]:w-[8.5rem]"
			style:--share={share}
			aria-hidden="true"
		></span>{/if}
</svelte:element>
{#if pair.on}
	<span
		class={[
			'absolute top-1/2 right-2 grid size-7 mr-2 -translate-y-1/2 place-items-center rounded-full border-2 text-accent-ink pointer-events-none transition-[background-color,border-color] duration-150 ease-[ease] motion-reduce:transition-none',
			chosen ? 'border-accent bg-accent' : 'border-line'
		]}
		aria-hidden="true"
	>
		{#if chosen}<IconCheck class="size-4" />{/if}
	</span>
{:else}
	<span class="absolute top-1/2 right-2 -translate-y-1/2"
		><FavoriteButton channelId={channel.channelId} name={label} /></span
	>
{/if}
