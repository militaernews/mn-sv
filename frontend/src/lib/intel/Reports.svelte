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
	<h2
		id="intel-reports"
		class="[font-family:var(--font-display)] text-[1.3rem] font-extrabold tracking-[-0.01em] text-strong"
	>
		{m.feedReports()}
	</h2>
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
	<ul class="mt-3 overflow-clip rounded-2xl border border-line bg-card">
		{#each shown as { key, region, text, channel, at } (key)}
			<li
				class={[
					'border-t border-line px-4 py-[0.8rem] first:border-t-0',
					fresh.has(key) ? 'bg-accent-soft' : 'bg-card'
				]}
				animate:flip={{ duration: prefersReducedMotion.current ? 0 : 250 }}
			>
				<p
					class="flex min-w-0 flex-wrap items-center gap-x-[0.7rem] gap-y-0 text-[0.8rem] text-muted"
				>
					<a class="py-1 font-bold text-strong hover:text-accent" href="/intel/{region}">
						<span aria-hidden="true">{regionFlag(region) ?? ''}</span>
						{regionName(region, locale)}
					</a>
					<span class="max-w-56 overflow-hidden text-ellipsis whitespace-nowrap">{channel}</span>
					<time datetime={new Date(at * 1000).toISOString()} title={formatDateTime(at)}>
						{ago(at * 1000, now, locale)}
					</time>
					{#if fresh.has(key)}<span
							class="rounded-full bg-accent px-2 py-0 text-[0.7rem] font-extrabold text-accent-ink"
							>{m.intelNew()}</span
						>{/if}
				</p>
				<p class="mt-[0.1rem] text-[0.925rem] leading-[1.45] [overflow-wrap:anywhere] text-strong">
					{text}
				</p>
			</li>
		{/each}
	</ul>
	{#if list.length > many}
		<button
			type="button"
			class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 mt-3"
			onclick={() => (many += STEP)}
		>
			{m.intelShowMore()}
		</button>
	{/if}
</section>
