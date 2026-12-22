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
	<h2 id="intel-channels" class="i-h2">{m.intelFeedTitle()}</h2>
	<p class="i-lead">{m.intelFeedText()}</p>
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
	<ol>
		{#each all ? rows : rows.slice(0, FIRST) as row, index (row.channelId)}
			<li>
				<a href="/newsmix/channel/{row.channelId}">
					<span class="place">{index + 1}</span>
					<ChannelAvatar username={row.username} name={row.name} size="xs" />
					<span class="name">
						{row.name}
						{#if regionFlag(row.bias)}<span aria-hidden="true">{regionFlag(row.bias)}</span>{/if}
					</span>
					<span class="posts">{full(row.posts, localeState.value)}</span>
					<span class="bar" aria-hidden="true">
						<span style:width="{(row.posts / most) * 100}%"></span>
					</span>
				</a>
			</li>
		{/each}
	</ol>
	{#if rows.length > FIRST}
		<button type="button" class="btn btn-outline mt-3" onclick={() => (all = !all)}>
			{all ? m.intelShowLess() : m.intelShowAll({ count: rows.length })}
		</button>
	{/if}
</section>

<style>
	ol {
		margin-top: 0.6rem;
	}
	a {
		display: grid;
		min-height: 2.9rem;
		grid-template-columns: 1.4rem auto minmax(0, 1fr) auto;
		align-content: center;
		align-items: center;
		gap: 0 0.6rem;
		border-radius: 0.7rem;
		padding: 0.35rem 0.5rem;
		font-size: 0.9rem;
		transition: background-color 120ms ease;
	}
	a:hover {
		background: var(--bg-2);
	}
	.place {
		text-align: right;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 600;
		color: var(--strong);
	}
	.posts {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.bar {
		height: 3px;
		grid-column: 3 / -1;
		margin-top: 0.15rem;
		border-radius: 2px;
		background: var(--bg-2);
	}
	.bar span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--accent);
		transition: width 350ms ease;
	}
	@media (prefers-reduced-motion: reduce) {
		a,
		.bar span {
			transition: none;
		}
	}
</style>
