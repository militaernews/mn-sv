<script lang="ts">
	/** The channels somebody opened last, one tap away. */
	import { m } from '#lib/paraglide/messages.js';
	import { displayName } from '#lib/newsmix/names.js';
	import type { ChannelSummary } from '#lib/newsmix/types.js';
	import ChannelAvatar from './ChannelAvatar.svelte';

	interface Props {
		channels: ChannelSummary[];
		/** Avatars in a row with the name below, for narrow places. */
		row?: boolean;
	}
	let { channels, row = false }: Props = $props();
</script>

<section aria-label={m.nmRecentChannels()}>
	<h3 class="mb-[0.3rem] pl-[0.65rem] text-[0.8rem] font-bold text-muted">
		{m.nmRecentChannels()}
	</h3>
	<ul class={row ? 'grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-1' : undefined}>
		{#each channels as channel (channel.channelId)}
			{const label = $derived(displayName(channel.name, channel.username, channel.language))}
			<li>
				<a
					class={[
						'flex min-w-0 min-h-[2.4rem] items-center rounded-[0.6rem] font-semibold text-ink transition-[background-color] duration-150 ease-[ease] hover:bg-[color-mix(in_srgb,var(--accent)_9%,transparent)] hover:text-strong focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent',
						row
							? 'flex-col gap-[0.3rem] px-1 py-2 text-[0.75rem]'
							: 'gap-[0.6rem] px-[0.65rem] py-[0.2rem] text-[0.875rem]'
					]}
					href="/newsmix/channel/{channel.channelId}"
					title={label}
				>
					<ChannelAvatar
						name={label}
						username={channel.username}
						avatarUrl={channel.avatar}
						size={row ? 'sm' : 'xs'}
					/>
					<span class={['min-w-0 truncate', row && 'max-w-full']}>{label}</span>
				</a>
			</li>
		{/each}
	</ul>
</section>
