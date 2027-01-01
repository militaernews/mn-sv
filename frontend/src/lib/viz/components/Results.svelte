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
	<div class="narrow grid grid-cols-[minmax(0,1fr)] gap-[0.6rem]">
		<Timeline hits={ofKind} mode={asked.mode} bind:picked />
		<div class="row flex items-center justify-between gap-3 max-[40rem]:flex-wrap">
			{#if kinds.length > 1}
				<FilterChips
					options={[{ id: 'all', label: m.vizAll(), count: hits.length }, ...kinds]}
					bind:value={kind}
					label={m.vizKind()}
					small
				/>
			{:else}
				<p class="text-sm font-semibold text-ink">{m.vizFound({ count: list.length })}</p>
			{/if}
			<select
				class="min-h-11 flex-none rounded-full border border-line bg-card px-[0.9rem] text-sm font-semibold text-strong"
				bind:value={order}
				aria-label={m.vizOrder()}
			>
				{#each ORDERS as id (id)}<option value={id}>{ORDER_NAME[id]()}</option>{/each}
			</select>
		</div>
	</div>

	{#if list.length}
		<ul
			class="grid-of-hits grid grid-cols-[repeat(auto-fill,minmax(min(100%,10.5rem),1fr))] gap-3 max-[40rem]:grid-cols-2"
		>
			{#each list as hit, index (hitKey(hit))}
				<li
					class="motion-safe:animate-[arrive_260ms_ease-out_backwards] motion-safe:[animation-delay:calc(var(--i)*28ms)]"
					style:--i={Math.min(index, 11)}
					animate:flip={{ duration: 220 }}
				>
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
		<p class="none rounded-[1.1rem] bg-page-2 p-6 text-center text-ink">
			{m.vizNoneLeft()}
			<button
				type="button"
				class="min-h-11 px-2 font-bold text-accent underline underline-offset-[0.25em]"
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
	@keyframes -global-arrive {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
	}
</style>
