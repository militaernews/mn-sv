<script lang="ts">
	/** Events that several channels reported: who was first, and how long the others took. */
	import { ago, span } from '../convert/time.js';
	import { localeState } from '../locale.svelte.js';
	import ChannelAvatar from '../newsmix/components/ChannelAvatar.svelte';
	import { regionCodes, regionFlag } from '../newsmix/regions.js';
	import { storyLink, type Stories, type Story } from '../newsmix/stories.js';
	import { m } from '../paraglide/messages.js';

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
	<h2
		id="intel-stories"
		class="[font-family:var(--font-display)] text-[1.3rem] font-extrabold tracking-[-0.01em] text-strong"
	>
		{m.intelStories()}
	</h2>
	<p class="mt-[0.3rem] max-w-[44rem] text-[0.925rem] leading-[1.5] text-muted">
		{m.intelStoriesText()}
	</p>
	<ul
		class="mt-[0.9rem] grid grid-cols-[repeat(auto-fill,minmax(min(100%,24rem),1fr))] items-start gap-3"
	>
		{#each shown as story, index (story.firstAt + story.title)}
			{const channels = $derived(order(story))}
			{const took = $derived(Math.max(1, story.lastAt - story.firstAt))}
			{const countries = $derived(flags(story))}
			<li class="rounded-2xl border border-line bg-card p-4">
				<h3 class="text-[0.975rem] leading-[1.4] font-bold [overflow-wrap:anywhere] text-strong">
					{story.title}
				</h3>
				<p class="mt-[0.3rem] flex flex-wrap gap-x-3 gap-y-[0.1rem] text-[0.8rem] text-muted">
					<span>{ago(story.firstAt * 1000, now, locale)}</span>
					<span>{m.intelStoryChannels({ count: story.channels.length })}</span>
					{#if countries.length > 1}
						<span aria-hidden="true">
							{countries.map((code) => regionFlag(code) ?? '').join(' ')}
						</span>
					{/if}
				</p>
				<ol class="mx-[-0.5rem] mt-[0.6rem]">
					{#each open.includes(index) ? channels : channels.slice(0, FEW) as channel, place (channel.channelId)}
						<li>
							<a
								class="grid min-h-11 grid-cols-[auto_minmax(0,1.3fr)_minmax(3rem,1fr)_4.7rem] items-center gap-[0.6rem] rounded-[0.7rem] px-2 py-[0.2rem] text-[0.85rem] transition-colors duration-[120ms] ease-[ease] hover:bg-page-2 motion-reduce:transition-none"
								href={storyLink(channel)}
								target={channel.username ? '_blank' : undefined}
								rel={channel.username ? 'noreferrer' : undefined}
							>
								<ChannelAvatar name={channel.name} username={channel.username} size="xs" />
								<span
									class="overflow-hidden text-ellipsis whitespace-nowrap font-semibold text-strong"
									>{channel.name}</span
								>
								<span class="relative mx-[5px] h-0.5 rounded-[1px] bg-line" aria-hidden="true">
									<span
										class={[
											'absolute top-1/2 size-[10px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent',
											place ? 'bg-card' : 'bg-accent'
										]}
										style:left="{((channel.postedAt - story.firstAt) / took) * 100}%"
									></span>
								</span>
								<span class="text-right text-[0.8rem] tabular-nums text-ink">
									{place
										? `+${span(channel.postedAt - story.firstAt, locale)}`
										: m.intelStoryFirst()}
								</span>
							</a>
						</li>
					{/each}
				</ol>
				{#if channels.length > FEW && !open.includes(index)}
					<button
						type="button"
						class="min-h-11 text-[0.85rem] font-bold text-accent"
						onclick={() => (open = [...open, index])}
					>
						{m.intelShowAll({ count: channels.length })}
					</button>
				{/if}
			</li>
		{/each}
	</ul>
	{#if data.stories.length > FIRST}
		<button
			type="button"
			class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 mt-3"
			onclick={() => (all = !all)}
		>
			{all ? m.intelShowLess() : m.intelShowAll({ count: data.stories.length })}
		</button>
	{/if}
	<p class="mt-3 text-[0.8rem] text-muted">{m.intelStoryReports({ count: data.reports })}</p>
</section>
