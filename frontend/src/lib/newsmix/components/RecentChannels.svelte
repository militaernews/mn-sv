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

<section class={['recent', row && 'as-row']} aria-label={m.nmRecentChannels()}>
	<h3>{m.nmRecentChannels()}</h3>
	<ul>
		{#each channels as channel (channel.channelId)}
			{const label = $derived(displayName(channel.name, channel.username, channel.language))}
			<li>
				<a href="/newsmix/channel/{channel.channelId}" title={label}>
					<ChannelAvatar
						name={label}
						username={channel.username}
						avatarUrl={channel.avatar}
						size={row ? 'sm' : 'xs'}
					/>
					<span>{label}</span>
				</a>
			</li>
		{/each}
	</ul>
</section>

<style>
	h3 {
		margin-bottom: 0.3rem;
		padding-left: 0.65rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	a {
		display: flex;
		min-width: 0;
		min-height: 2.4rem;
		align-items: center;
		gap: 0.6rem;
		border-radius: 0.6rem;
		padding: 0.2rem 0.65rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink);
		transition: background-color 150ms ease;
	}
	a:hover {
		background: color-mix(in srgb, var(--accent) 9%, transparent);
		color: var(--strong);
	}
	a:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	a span:last-child {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.as-row ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(4.5rem, 1fr));
		gap: 0.25rem;
	}
	.as-row a {
		flex-direction: column;
		gap: 0.3rem;
		padding: 0.5rem 0.25rem;
		font-size: 0.75rem;
	}
	.as-row a span:last-child {
		max-width: 100%;
	}
</style>
