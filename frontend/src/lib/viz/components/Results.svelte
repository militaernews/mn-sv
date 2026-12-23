<script lang="ts">
	/** The answer to one search: a sentence, a timeline and the results, which can be narrowed
	 *  down. A new search needs a new one of these (`{#key asked}`). */
	import { flip } from 'svelte/animate';
	import FilterChips from '#lib/FilterChips.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import type { Asked } from '../desk.svelte.js';
	import { ORDER_NAME, kindName } from '../names.js';
	import { ORDERS, kindOf, oldest, ordered, postedAt, type Kind, type Order } from '../search.js';
	import { hitKey, type SearchHit } from '../SearchHit.js';
	import { haptic } from '../telegram.js';
	import { within, type Span } from '../timeline.js';
	import Answer from './Answer.svelte';
	import HitCard from './HitCard.svelte';
	import HitView from './HitView.svelte';
	import Timeline from './Timeline.svelte';

	let { asked, hits }: { asked: Asked; hits: readonly SearchHit[] } = $props();

	const now = Date.now();
	let kind = $state<'all' | Kind>('all');
	let order = $state<Order>('match');
	let picked = $state<Span | null>(null);
	let opened = $state.raw<SearchHit | null>(null);

	const kindOfHit = (hit: SearchHit) => kindOf(hit.score, asked.mode);
	const kinds = $derived(
		(['same', 'text', 'alike'] as const)
			.map((id) => ({
				id,
				label: kindName(id, asked.mode),
				count: hits.filter((hit) => kindOfHit(hit) === id).length
			}))
			.filter(({ count }) => count)
	);
	const first = $derived(oldest(hits.filter((hit) => kindOfHit(hit) === 'same')));
	const ofKind = $derived(kind === 'all' ? hits : hits.filter((hit) => kindOfHit(hit) === kind));
	const list = $derived(
		ordered(picked ? ofKind.filter((hit) => within(postedAt(hit), picked!)) : ofKind, order)
	);

	function open(hit: SearchHit) {
		opened = hit;
		haptic('light');
	}
</script>

<Answer {asked} {hits} {now} onopen={open} />

{#if hits.length}
	<div class="narrow">
		<Timeline hits={ofKind} mode={asked.mode} bind:picked />
		<div class="row">
			{#if kinds.length > 1}
				<FilterChips
					options={[{ id: 'all', label: m.vizAll(), count: hits.length }, ...kinds]}
					bind:value={kind}
					label={m.vizKind()}
					small
				/>
			{:else}
				<p>{m.vizFound({ count: list.length })}</p>
			{/if}
			<select bind:value={order} aria-label={m.vizOrder()}>
				{#each ORDERS as id (id)}<option value={id}>{ORDER_NAME[id]()}</option>{/each}
			</select>
		</div>
	</div>

	{#if list.length}
		<ul class="grid-of-hits">
			{#each list as hit, index (hitKey(hit))}
				<li style:--i={Math.min(index, 11)} animate:flip={{ duration: 220 }}>
					<HitCard
						{hit}
						{now}
						mode={asked.mode}
						first={hit === first && kinds[0]?.count > 1}
						onopen={() => open(hit)}
					/>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="none">
			{m.vizNoneLeft()}
			<button
				type="button"
				onclick={() => {
					kind = 'all';
					picked = null;
				}}>{m.vizShowAll()}</button
			>
		</p>
	{/if}
{/if}

<HitView {asked} {list} {now} bind:hit={opened} />

<style>
	.narrow {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.6rem;
	}
	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}
	.row > p {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink);
	}
	select {
		min-height: 2.75rem;
		flex: none;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 0.9rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--strong);
	}
	.grid-of-hits {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 10.5rem), 1fr));
		gap: 0.75rem;
	}
	.none {
		border-radius: 1.1rem;
		background: var(--bg-2);
		padding: 1.5rem;
		text-align: center;
		color: var(--ink);
	}
	.none button {
		min-height: 2.75rem;
		padding-inline: 0.5rem;
		font-weight: 700;
		text-decoration: underline;
		text-underline-offset: 0.25em;
		color: var(--accent);
	}
	@media (width < 40rem) {
		.grid-of-hits {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.row {
			flex-wrap: wrap;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		li {
			animation: arrive 260ms ease-out backwards;
			animation-delay: calc(var(--i) * 28ms);
		}
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
	}
</style>
