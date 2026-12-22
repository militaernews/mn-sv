<script lang="ts">
	/** The newest report of every country in one list, to be narrowed to one country. */
	import { flip } from 'svelte/animate';
	import { prefersReducedMotion } from 'svelte/motion';
	import FilterChips from '../FilterChips.svelte';
	import { ago } from '../convert/time.js';
	import { formatDateTime } from '../date.js';
	import { localeState } from '../locale.svelte.js';
	import { regionFlag, regionName } from '../newsmix/regions.js';
	import { m } from '../paraglide/messages.js';
	import { followed } from './followed.svelte.js';
	import type { Report } from './reports.js';

	interface Props {
		reports: Report[];
		/** Keys of the reports that came in while the page was open. */
		fresh: Set<string>;
		now: number;
	}
	let { reports, fresh, now }: Props = $props();

	const STEP = 10;
	const locale = $derived(localeState.value);
	let chosen = $state('all');
	let many = $state(STEP);

	const byCountry = $derived.by(() => {
		const count = new Map<string, number>();
		for (const { region } of reports) count.set(region, (count.get(region) ?? 0) + 1);
		return [...count].sort((a, b) => b[1] - a[1]);
	});
	const mine = $derived(reports.filter(({ region }) => followed.has(region)));
	const options = $derived([
		{ id: 'all', label: m.intelAllCountries() },
		...(mine.length ? [{ id: 'mine', label: m.intelYours(), count: mine.length }] : []),
		...byCountry.map(([code, count]) => ({
			id: code,
			label: `${regionFlag(code) ?? ''} ${regionName(code, locale)}`,
			count
		}))
	]);
	const list = $derived(
		chosen === 'all'
			? reports
			: chosen === 'mine'
				? mine
				: reports.filter(({ region }) => region === chosen)
	);
	const shown = $derived(list.slice(0, many));
</script>

<section aria-labelledby="intel-reports" id="reports">
	<h2 id="intel-reports" class="i-h2">{m.feedReports()}</h2>
	{#if byCountry.length > 1}
		<div class="mt-3">
			<FilterChips
				small
				label={m.intelRegions()}
				{options}
				bind:value={chosen}
				onpick={() => (many = STEP)}
			/>
		</div>
	{/if}
	<ul>
		{#each shown as { key, region, text, channel, at } (key)}
			<li
				class={{ fresh: fresh.has(key) }}
				animate:flip={{ duration: prefersReducedMotion.current ? 0 : 250 }}
			>
				<p class="meta">
					<a href="/intel/{region}">
						<span aria-hidden="true">{regionFlag(region) ?? ''}</span>
						{regionName(region, locale)}
					</a>
					<span class="channel">{channel}</span>
					<time datetime={new Date(at * 1000).toISOString()} title={formatDateTime(at)}>
						{ago(at * 1000, now, locale)}
					</time>
					{#if fresh.has(key)}<span class="new">{m.intelNew()}</span>{/if}
				</p>
				<p class="text">{text}</p>
			</li>
		{/each}
	</ul>
	{#if list.length > many}
		<button type="button" class="btn btn-outline mt-3" onclick={() => (many += STEP)}>
			{m.intelShowMore()}
		</button>
	{/if}
</section>

<style>
	ul {
		margin-top: 0.75rem;
		overflow: clip;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
	}
	li {
		padding: 0.8rem 1rem;
		background: var(--card);
	}
	li + li {
		border-top: 1px solid var(--line);
	}
	.fresh {
		background: var(--accent-soft);
	}
	.meta {
		display: flex;
		min-width: 0;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.7rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.meta a {
		padding-block: 0.25rem;
		font-weight: 700;
		color: var(--strong);
	}
	.meta a:hover {
		color: var(--accent);
	}
	.channel {
		overflow: hidden;
		max-width: 14rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.new {
		border-radius: 999px;
		background: var(--accent);
		padding: 0 0.5rem;
		font-size: 0.7rem;
		font-weight: 800;
		color: var(--accent-ink);
	}
	.text {
		margin-top: 0.1rem;
		font-size: 0.925rem;
		line-height: 1.45;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
</style>
