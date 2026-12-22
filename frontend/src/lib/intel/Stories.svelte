<script lang="ts">
	/** Events that several channels reported: who was first, and how long the others took. */
	import { ago } from '../convert/time.js';
	import { localeState } from '../locale.svelte.js';
	import ChannelAvatar from '../newsmix/components/ChannelAvatar.svelte';
	import { regionCodes, regionFlag } from '../newsmix/regions.js';
	import { storyLink, type Stories, type Story } from '../newsmix/stories.js';
	import { m } from '../paraglide/messages.js';
	import { span } from './measures.js';

	let { data, now }: { data: Stories; now: number } = $props();

	const FIRST = 4;
	/** Channels of one story before somebody asks for all. */
	const FEW = 5;

	const locale = $derived(localeState.value);
	let all = $state(false);
	let open = $state<number[]>([]);
	const shown = $derived(all ? data.stories : data.stories.slice(0, FIRST));

	const order = (story: Story) => story.channels.toSorted((a, b) => a.postedAt - b.postedAt);
	const flags = (story: Story) => [
		...new Set(story.channels.flatMap((channel) => regionCodes(channel.bias)))
	];
</script>

<section aria-labelledby="intel-stories">
	<h2 id="intel-stories" class="i-h2">{m.intelStories()}</h2>
	<p class="i-lead">{m.intelStoriesText()}</p>
	<ul class="stories">
		{#each shown as story, index (story.firstAt + story.title)}
			{const channels = $derived(order(story))}
			{const took = $derived(Math.max(1, story.lastAt - story.firstAt))}
			{const countries = $derived(flags(story))}
			<li>
				<h3>{story.title}</h3>
				<p class="meta">
					<span>{ago(story.firstAt * 1000, now, locale)}</span>
					<span>{m.intelStoryChannels({ count: story.channels.length })}</span>
					{#if countries.length > 1}
						<span class="flags" aria-hidden="true">
							{countries.map((code) => regionFlag(code) ?? '').join(' ')}
						</span>
					{/if}
				</p>
				<ol>
					{#each open.includes(index) ? channels : channels.slice(0, FEW) as channel, place (channel.channelId)}
						<li>
							<a
								href={storyLink(channel)}
								target={channel.username ? '_blank' : undefined}
								rel={channel.username ? 'noreferrer' : undefined}
							>
								<ChannelAvatar name={channel.name} username={channel.username} size="xs" />
								<span class="who">{channel.name}</span>
								<span class="track" aria-hidden="true">
									<span
										class={{ first: !place }}
										style:left="{((channel.postedAt - story.firstAt) / took) * 100}%"
									></span>
								</span>
								<span class="delay">
									{place
										? `+${span(channel.postedAt - story.firstAt, locale)}`
										: m.intelStoryFirst()}
								</span>
							</a>
						</li>
					{/each}
				</ol>
				{#if channels.length > FEW && !open.includes(index)}
					<button type="button" onclick={() => (open = [...open, index])}>
						{m.intelShowAll({ count: channels.length })}
					</button>
				{/if}
			</li>
		{/each}
	</ul>
	{#if data.stories.length > FIRST}
		<button type="button" class="btn btn-outline mt-3" onclick={() => (all = !all)}>
			{all ? m.intelShowLess() : m.intelShowAll({ count: data.stories.length })}
		</button>
	{/if}
	<p class="base">{m.intelStoryReports({ count: data.reports })}</p>
</section>

<style>
	.stories {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 24rem), 1fr));
		align-items: start;
		gap: 0.75rem;
		margin-top: 0.9rem;
	}
	.stories > li {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1rem;
	}
	h3 {
		font-size: 0.975rem;
		font-weight: 700;
		line-height: 1.4;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		gap: 0.1rem 0.75rem;
		margin-top: 0.3rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	ol {
		margin: 0.6rem -0.5rem 0;
	}
	ol a {
		display: grid;
		min-height: 2.75rem;
		grid-template-columns: auto minmax(0, 1.3fr) minmax(3rem, 1fr) 4.7rem;
		align-items: center;
		gap: 0.6rem;
		border-radius: 0.7rem;
		padding: 0.2rem 0.5rem;
		font-size: 0.85rem;
		transition: background-color 120ms ease;
	}
	ol a:hover {
		background: var(--bg-2);
	}
	.who {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 600;
		color: var(--strong);
	}
	.track {
		position: relative;
		height: 2px;
		margin-inline: 5px;
		border-radius: 1px;
		background: var(--line);
	}
	.track span {
		position: absolute;
		top: 50%;
		width: 10px;
		height: 10px;
		transform: translate(-50%, -50%);
		border: 2px solid var(--accent);
		border-radius: 999px;
		background: var(--card);
	}
	.track .first {
		background: var(--accent);
	}
	.delay {
		text-align: right;
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
	}
	.stories button {
		min-height: 2.75rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--accent);
	}
	.base {
		margin-top: 0.75rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	@media (prefers-reduced-motion: reduce) {
		ol a {
			transition: none;
		}
	}
</style>
