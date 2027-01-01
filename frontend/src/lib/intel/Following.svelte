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
	<h2
		id="intel-yours"
		class="[font-family:var(--font-display)] text-[1.3rem] font-extrabold tracking-[-0.01em] text-strong"
	>
		{m.intelYours()}
	</h2>
	{#if cards.length}
		<ul class="mt-3 grid grid-cols-[repeat(auto-fill,minmax(min(100%,16.5rem),1fr))] gap-3">
			{#each cards as { code, row, headline, name, trend, unread } (code)}
				<li class="relative" animate:flip={{ duration: still }} in:fade={{ duration: still }}>
					<a
						class="flex h-full flex-col gap-2 rounded-2xl border border-line bg-card px-4 py-[0.9rem] transition-colors duration-150 ease-[ease] hover:border-accent motion-reduce:transition-none"
						href="/intel/{code}"
					>
						<span class="flex min-w-0 items-center gap-[0.55rem] pr-[2.2rem]">
							<span class="text-xl leading-none" aria-hidden="true">{regionFlag(code) ?? ''}</span>
							<span
								class="overflow-hidden text-ellipsis whitespace-nowrap font-extrabold text-strong"
								>{name}</span
							>
							{#if unread}<span
									class="flex-none rounded-full bg-accent px-2 py-[0.05rem] text-[0.7rem] font-extrabold text-accent-ink"
									>{m.intelNew()}</span
								>{/if}
						</span>
						{#if row}
							<span
								class="flex flex-wrap items-center gap-x-[0.65rem] gap-y-1 text-[0.8rem] text-ink"
							>
								<Weeks weeks={row.weeks} />
								<span>{m.intelPostsWeek({ count: full(row.weeks.at(-1) ?? 0, locale) })}</span>
								{#if trend !== null}<ChangeMark value={trend} />{/if}
							</span>
						{/if}
						{#if headline}
							<span class="line-clamp-2 text-[0.9rem] leading-[1.4] text-strong"
								>{headline.text}</span
							>
							<span class="mt-auto text-[0.78rem] text-muted"
								>{headline.channel} · {ago(headline.at * 1000, now, locale)}</span
							>
						{:else}
							<span class="mt-auto text-[0.78rem] text-muted">{m.intelNoFigures()}</span>
						{/if}
					</a>
					<span class="absolute top-[0.3rem] right-[0.3rem]"
						><FollowButton {code} {name} bare /></span
					>
				</li>
			{/each}
		</ul>
	{:else}
		<div class="mt-3 rounded-2xl border border-dashed border-line p-4">
			<p class="max-w-[38rem] text-[0.9rem] leading-normal text-ink">{m.intelYoursText()}</p>
			{#if offered.length}
				<ul class="mt-3 flex flex-wrap gap-2">
					{#each offered as { region, headlines } (region)}
						<li>
							<button
								type="button"
								class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line bg-card px-[0.95rem] text-sm font-bold text-strong transition-[border-color] duration-150 ease-[ease] hover:border-accent motion-reduce:transition-none"
								onclick={() => followed.toggle(region, headlines[0]?.at)}
							>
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
