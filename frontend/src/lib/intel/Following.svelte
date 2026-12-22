<script lang="ts">
	/** The countries somebody follows, each with its newest report. Until there are any, the
	 *  busiest countries are offered. */
	import { onMount } from 'svelte';
	import { flip } from 'svelte/animate';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade } from 'svelte/transition';
	import IconPlus from '~icons/lucide/plus';
	import { ago } from '../convert/time.js';
	import { localeState } from '../locale.svelte.js';
	import { full } from '../newsmix/format.js';
	import { regionFlag, regionName } from '../newsmix/regions.js';
	import { m } from '../paraglide/messages.js';
	import ChangeMark from './ChangeMark.svelte';
	import FollowButton from './FollowButton.svelte';
	import Weeks from './Weeks.svelte';
	import { followed } from './followed.svelte.js';
	import { change, type RegionRow } from './measures.js';

	let { regions, now }: { regions: RegionRow[]; now: number } = $props();

	onMount(() => followed.ensureLoaded());

	const locale = $derived(localeState.value);
	const still = $derived(prefersReducedMotion.current ? 0 : 220);
	const cards = $derived(
		followed.codes.map((code) => {
			const row = regions.find((region) => region.region === code) ?? null;
			const headline = row?.headlines[0];
			return {
				code,
				row,
				headline,
				name: regionName(code, locale),
				trend: row ? change(row.weeks) : null,
				unread: !!headline && headline.at > (followed.seen[code] ?? 0)
			};
		})
	);
	const offered = $derived(regions.toSorted((a, b) => b.posts - a.posts).slice(0, 5));
</script>

<section aria-labelledby="intel-yours">
	<h2 id="intel-yours" class="i-h2">{m.intelYours()}</h2>
	{#if cards.length}
		<ul class="mine">
			{#each cards as { code, row, headline, name, trend, unread } (code)}
				<li animate:flip={{ duration: still }} in:fade={{ duration: still }}>
					<a href="/intel/{code}">
						<span class="top">
							<span class="flag" aria-hidden="true">{regionFlag(code) ?? ''}</span>
							<span class="name">{name}</span>
							{#if unread}<span class="unread">{m.intelNew()}</span>{/if}
						</span>
						{#if row}
							<span class="pace">
								<Weeks weeks={row.weeks} />
								<span>{m.intelPostsWeek({ count: full(row.weeks.at(-1) ?? 0, locale) })}</span>
								{#if trend !== null}<ChangeMark value={trend} />{/if}
							</span>
						{/if}
						{#if headline}
							<span class="headline">{headline.text}</span>
							<span class="when">{headline.channel} · {ago(headline.at * 1000, now, locale)}</span>
						{:else}
							<span class="when">{m.intelNoFigures()}</span>
						{/if}
					</a>
					<span class="star"><FollowButton {code} {name} bare /></span>
				</li>
			{/each}
		</ul>
	{:else}
		<div class="empty">
			<p>{m.intelYoursText()}</p>
			{#if offered.length}
				<ul class="offers">
					{#each offered as { region, headlines } (region)}
						<li>
							<button type="button" onclick={() => followed.toggle(region, headlines[0]?.at)}>
								<IconPlus class="size-4" aria-hidden="true" />
								<span aria-hidden="true">{regionFlag(region) ?? ''}</span>
								{regionName(region, locale)}
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	{/if}
</section>

<style>
	.mine {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 16.5rem), 1fr));
		gap: 0.75rem;
		margin-top: 0.75rem;
	}
	.mine li {
		position: relative;
	}
	.mine a {
		display: flex;
		height: 100%;
		flex-direction: column;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.9rem 1rem;
		transition: border-color 150ms ease;
	}
	.mine a:hover {
		border-color: var(--accent);
	}
	.top {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.55rem;
		padding-right: 2.2rem;
	}
	.flag {
		font-size: 1.25rem;
		line-height: 1;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 800;
		color: var(--strong);
	}
	.unread {
		flex: none;
		border-radius: 999px;
		background: var(--accent);
		padding: 0.05rem 0.5rem;
		font-size: 0.7rem;
		font-weight: 800;
		color: var(--accent-ink);
	}
	.pace {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.65rem;
		font-size: 0.8rem;
		color: var(--ink);
	}
	.headline {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		font-size: 0.9rem;
		line-height: 1.4;
		color: var(--strong);
	}
	.when {
		margin-top: auto;
		font-size: 0.78rem;
		color: var(--muted);
	}
	.star {
		position: absolute;
		top: 0.3rem;
		right: 0.3rem;
	}
	.empty {
		margin-top: 0.75rem;
		border: 1px dashed var(--line);
		border-radius: 1rem;
		padding: 1rem;
	}
	.empty p {
		max-width: 38rem;
		font-size: 0.9rem;
		line-height: 1.5;
		color: var(--ink);
	}
	.offers {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.75rem;
	}
	.offers button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 0.95rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.offers button:hover {
		border-color: var(--accent);
	}
	@media (prefers-reduced-motion: reduce) {
		.mine a,
		.offers button {
			transition: none;
		}
	}
</style>
