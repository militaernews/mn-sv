<script lang="ts">
	/** What to compare: pairs to begin with, or channels that suit the one already picked. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { compact } from '#lib/newsmix/format.js';
	import { displayName } from '#lib/newsmix/names.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import type { ChannelSummary } from '#lib/newsmix/types.js';
	import ChannelAvatar from './ChannelAvatar.svelte';

	interface Props {
		/** The channel already picked, when only one side is empty. */
		picked: ChannelSummary | null;
		matches: ChannelSummary[];
		starts: { region: string; a: ChannelSummary; b: ChannelSummary }[];
		/** The address that compares two channels, in the order of the page. */
		href: (a: number, b: number) => string;
		/** The address with `channelId` on the empty side. */
		fill: (channelId: number) => string;
	}
	let { picked, matches, starts, href, fill }: Props = $props();

	const locale = $derived(localeState.value);
	const nameOf = (channel: ChannelSummary) =>
		displayName(channel.name, channel.username, channel.language);
</script>

{#snippet face(channel: ChannelSummary)}
	<ChannelAvatar
		name={nameOf(channel)}
		username={channel.username}
		avatarUrl={channel.avatar}
		size="sm"
	/>
{/snippet}

{#if picked && matches.length}
	<section>
		<h2>{m.nmVersusMatches({ name: nameOf(picked) })}</h2>
		<p>{m.nmVersusMatchesText()}</p>
		<ul>
			{#each matches as channel, i (channel.channelId)}
				<li style:--i={i}>
					<a href={fill(channel.channelId)} data-sveltekit-reset="false">
						{@render face(channel)}
						<span class="words">
							<strong>{nameOf(channel)}</strong>
							<small>
								{regionFlag(channel.region) ?? ''}
								{#if channel.subscribers !== null}
									{m.nmSubscribers()}: {compact(channel.subscribers, locale)}
								{:else}
									{m.nmTimesCited()}: {compact(channel.cited, locale)}
								{/if}
							</small>
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>
{:else if starts.length}
	<section>
		<h2>{m.nmVersusStarts()}</h2>
		<p>{m.nmVersusStartsText()}</p>
		<ul>
			{#each starts as { region, a, b }, i (region)}
				<li style:--i={i}>
					<a href={href(a.channelId, b.channelId)}>
						<span class="two">
							<span>{@render face(a)}</span>
							<span>{@render face(b)}</span>
						</span>
						<span class="words">
							<strong>{nameOf(a)}</strong>
							<strong>{nameOf(b)}</strong>
							<small>{regionFlag(region) ?? ''} {regionName(region, locale)}</small>
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	h2 {
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	p {
		margin-top: 0.15rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
		gap: 0.6rem;
		margin-top: 0.8rem;
	}
	a {
		display: flex;
		height: 100%;
		align-items: center;
		gap: 0.8rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.75rem 0.9rem;
		transition:
			transform 150ms ease,
			border-color 150ms ease;
	}
	a:hover {
		border-color: var(--accent);
		transform: translateY(-2px);
	}
	.words {
		display: grid;
		min-width: 0;
		line-height: 1.35;
	}
	.words strong {
		overflow: hidden;
		font-weight: 700;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--strong);
	}
	.words small {
		font-size: 0.8rem;
		color: var(--muted);
	}
	/* Two faces that lean on each other and part when somebody comes near. */
	.two {
		display: grid;
		flex: none;
	}
	.two span {
		border: 3px solid var(--card);
		border-radius: 999px;
		transition: transform 200ms ease;
	}
	.two span + span {
		margin: -0.9rem 0 0 1.3rem;
	}
	a:hover .two span:first-child {
		transform: translate(-3px, -3px);
	}
	a:hover .two span + span {
		transform: translate(3px, 3px);
	}
	@media (prefers-reduced-motion: no-preference) {
		li {
			animation: rise 320ms calc(var(--i) * 45ms) backwards ease-out;
		}
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		a,
		.two span {
			transition: none;
		}
		a:hover,
		a:hover .two span:first-child,
		a:hover .two span + span {
			transform: none;
		}
	}
</style>
