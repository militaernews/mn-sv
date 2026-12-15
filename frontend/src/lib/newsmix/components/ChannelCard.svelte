<script lang="ts">
	import { fly } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconQuote from '~icons/lucide/quote';
	import IconFileText from '~icons/lucide/file-text';
	import IconUsers from '~icons/lucide/users';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import { compact } from '#lib/newsmix/format.js';
	import { displayName } from '#lib/newsmix/names.js';
	import type { ChannelSummary } from '#lib/newsmix/types.js';
	import ChannelAvatar from './ChannelAvatar.svelte';
	import FavoriteButton from './FavoriteButton.svelte';
	import OfficialBadge from './OfficialBadge.svelte';

	interface Props {
		channel: ChannelSummary;
		/** Hide the figures, e.g. in compact related-channel lists. */
		figures?: boolean;
		/** Position in a freshly shown batch; staggers the entrance a little. */
		index?: number;
		/** A figure to show in place of the handle, e.g. the one a list is sorted by. */
		metric?: { value: number | null; label: string } | null;
	}

	let { channel, figures = true, index = 0, metric = null }: Props = $props();

	const enter = $derived(
		prefersReducedMotion.current
			? { duration: 0 }
			: { y: 6, duration: 180, delay: Math.min(index, 12) * 18 }
	);

	const locale = $derived(localeState.value);
	const flag = $derived(regionFlag(channel.region));
	const region = $derived(regionName(channel.region, locale));
	// Channels named in another script get a readable Latin label.
	const label = $derived(displayName(channel.name, channel.username, channel.language));
</script>

<li class="nm-card group relative" in:fly={enter}>
	<a
		href="/newsmix/channel/{channel.channelId}"
		class="flex min-h-[72px] items-center gap-3 rounded-[inherit] py-3 pr-14 pl-3 transition-colors hover:bg-base-300/40 focus-visible:bg-base-300/40 sm:pr-24 sm:pl-4"
	>
		<ChannelAvatar
			name={label}
			username={channel.username}
			avatarUrl={channel.avatar}
			size="md"
			transitionId={channel.channelId}
		/>
		<span class="min-w-0 flex-1">
			<span class="flex min-w-0 items-center gap-1.5">
				<span
					class="truncate leading-tight font-semibold"
					title={label === channel.name ? undefined : channel.name}>{label}</span
				>
				{#if channel.official}<OfficialBadge size="xs" />{/if}
			</span>
			<span class="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-base-content/60">
				{#if metric}
					<span class="truncate font-mono tabular-nums" title={metric.label}>
						{metric.value == null ? '—' : compact(metric.value, locale)}
						<span class="font-sans">{metric.label}</span>
					</span>
				{:else if channel.subscribers != null}
					<span class="flex min-w-0 items-center gap-1" title={m.nmSubscribers()}>
						<IconUsers class="size-3.5 shrink-0" aria-hidden="true" />
						<span class="truncate font-mono tabular-nums"
							>{compact(channel.subscribers, locale)}</span
						>
						<span class="sr-only">{m.nmSubscribers()}</span>
					</span>
				{:else if channel.username}
					<span class="truncate">@{channel.username}</span>
				{/if}
				{#if channel.region}
					<span class="shrink-0" aria-hidden="true">·</span>
					<span class="shrink-0 truncate" title={region}>
						{#if flag}<span aria-hidden="true">{flag}</span>
							<span class="sr-only sm:not-sr-only">{region}</span>{:else}{region}{/if}
					</span>
				{/if}
				{#if channel.language}
					<span class="hidden shrink-0 sm:inline" aria-hidden="true">·</span>
					<span class="hidden truncate sm:inline">{channel.language}</span>
				{/if}
			</span>
		</span>
		{#if figures}
			<span
				class="hidden shrink-0 items-center gap-3 font-mono text-xs text-base-content/60 md:flex"
			>
				<span class="inline-flex items-center gap-1" title={m.nmCited()}>
					<IconQuote class="size-3.5" aria-hidden="true" />
					<span class="sr-only">{m.nmCited()}</span>{compact(channel.cited, locale)}
				</span>
				<span class="inline-flex items-center gap-1" title={m.nmPosts()}>
					<IconFileText class="size-3.5" aria-hidden="true" />
					<span class="sr-only">{m.nmPosts()}</span>{compact(channel.posts, locale)}
				</span>
			</span>
		{/if}
		<IconChevronRight
			class="hidden size-4 shrink-0 text-base-content/30 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none sm:block"
			aria-hidden="true"
		/>
	</a>
	<span class="absolute top-1/2 right-2 -translate-y-1/2 sm:right-10">
		<FavoriteButton channelId={channel.channelId} name={label} />
	</span>
</li>

<style>
	/* Long lists: the browser skips layout and paint for rows off screen. */
	.nm-card {
		content-visibility: auto;
		contain-intrinsic-size: auto 72px;
	}
</style>
