<script lang="ts">
	/** The channels behind most of the collected posts. */
	import FilterChips from '../FilterChips.svelte';
	import { localeState } from '../locale.svelte.js';
	import ChannelAvatar from '../newsmix/components/ChannelAvatar.svelte';
	import { full } from '../newsmix/format.js';
	import { regionFlag } from '../newsmix/regions.js';
	import { m } from '../paraglide/messages.js';

	interface Row {
		channelId: number;
		name: string;
		username: string | null;
		bias: string | null;
		posts: number;
	}
	let { recent, ever }: { recent: Row[]; ever: Row[] } = $props();

	const FIRST = 8;
	let span = $state<'recent' | 'ever'>('recent');
	let all = $state(false);
	const rows = $derived(span === 'recent' ? recent : ever);
	const most = $derived(Math.max(1, ...rows.map(({ posts }) => posts)));
</script>

<section aria-labelledby="intel-channels">
	<h2
		id="intel-channels"
		class="[font-family:var(--font-display)] text-[1.3rem] font-extrabold tracking-[-0.01em] text-strong"
	>
		{m.intelFeedTitle()}
	</h2>
	<p class="mt-[0.3rem] max-w-[44rem] text-[0.925rem] leading-[1.5] text-muted">
		{m.intelFeedText()}
	</p>
	<div class="mt-3">
		<FilterChips
			small
			label={m.intelFeedTitle()}
			options={[
				{ id: 'recent', label: m.intelFeedRecent() },
				{ id: 'ever', label: m.intelFeedAll() }
			]}
			bind:value={span}
		/>
	</div>
	<ol class="mt-[0.6rem]">
		{#each all ? rows : rows.slice(0, FIRST) as row, index (row.channelId)}
			<li>
				<a
					class="grid min-h-[2.9rem] grid-cols-[1.4rem_auto_minmax(0,1fr)_auto] content-center items-center gap-x-[0.6rem] gap-y-0 rounded-[0.7rem] px-2 py-[0.35rem] text-[0.9rem] transition-colors duration-[120ms] ease-[ease] hover:bg-page-2 motion-reduce:transition-none"
					href="/newsmix/channel/{row.channelId}"
				>
					<span class="text-right text-xs tabular-nums text-muted">{index + 1}</span>
					<ChannelAvatar username={row.username} name={row.name} size="xs" />
					<span class="overflow-hidden text-ellipsis whitespace-nowrap font-semibold text-strong">
						{row.name}
						{#if regionFlag(row.bias)}<span aria-hidden="true">{regionFlag(row.bias)}</span>{/if}
					</span>
					<span class="font-bold tabular-nums text-strong"
						>{full(row.posts, localeState.value)}</span
					>
					<span
						class="mt-[0.15rem] block h-[3px] rounded-[2px] bg-page-2 [grid-column:3_/_-1]"
						aria-hidden="true"
					>
						<span
							class="block h-full rounded-[inherit] bg-accent transition-[width] duration-[350ms] ease-[ease] motion-reduce:transition-none"
							style:width="{(row.posts / most) * 100}%"
						></span>
					</span>
				</a>
			</li>
		{/each}
	</ol>
	{#if rows.length > FIRST}
		<button
			type="button"
			class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 mt-3"
			onclick={() => (all = !all)}
		>
			{all ? m.intelShowLess() : m.intelShowAll({ count: rows.length })}
		</button>
	{/if}
</section>
