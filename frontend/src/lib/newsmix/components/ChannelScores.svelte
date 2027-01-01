<script lang="ts">
	/** One number each for advertisers and for research, and what it is made of. */
	import CountUp from '#lib/CountUp.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import type { AudienceScore } from '#lib/newsmix/scores.js';

	interface Props {
		advertiser: AudienceScore;
		osint: AudienceScore;
	}
	let { advertiser, osint }: Props = $props();

	const PARTS: Record<string, () => string> = {
		audience: m.nmSubscribers,
		reach: m.nmEngErrName,
		interaction: m.nmEngErName,
		reach24: m.nmEngErr24Name,
		activity: m.nmPostsTracked,
		reliability: m.nmReliability,
		factuality: m.nmFactualityTitle,
		cited: m.nmTimesCited,
		centrality: m.nmCitingChannels,
		outgoing: m.nmCitationsOut,
		official: m.nmOfficial,
		coverage: m.nmLanguages,
		topics: m.nmTopics
	};
	const rows = $derived(
		[
			{ id: 'advertiser', title: m.nmScoreAdvertisers(), score: advertiser },
			{ id: 'osint', title: m.nmScoreOsint(), score: osint }
		].map(({ score, ...row }) => {
			const weights = score.parts.reduce((sum, part) => sum + part.weight, 0);
			return {
				...row,
				total: score.score,
				// What each part could give and what it gives, the largest first.
				parts: score.parts
					.map((part) => ({ ...part, most: (part.weight / weights) * 100 }))
					.sort((a, b) => b.most - a.most)
			};
		})
	);
</script>

<section
	class="min-w-0 rounded-card border border-line bg-card px-4 py-[1.1rem] md:px-6 md:py-[1.35rem]"
	aria-labelledby="nm-scores"
>
	<h2 id="nm-scores" class="text-[1.05rem] font-extrabold text-strong">{m.nmScoresTitle()}</h2>
	<p class="mt-[0.2rem] max-w-[65ch] text-sm text-muted">{m.nmScoresHow()}</p>
	<div class="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(18rem,100%),1fr))] gap-x-10 gap-y-6">
		{#each rows as row (row.id)}
			<div>
				<h3 class="text-[0.925rem] font-bold text-strong">{row.title}</h3>
				<p>
					<b class="text-[2rem] font-extrabold leading-[1.2] text-strong"
						><CountUp value={row.total} /></b
					><span class="text-[0.875rem] text-muted">/100</span>
				</p>
				<span class="block h-[0.6rem] overflow-hidden rounded-full bg-line" aria-hidden="true"
					><i
						class="block h-full rounded-full bg-accent motion-safe:animate-[nm-score-fill_700ms_calc(var(--i,0)*60ms)_cubic-bezier(0.2,0.9,0.25,1)_backwards]"
						style:width="{row.total}%"
					></i></span
				>
				<ul class="mt-[0.9rem] grid gap-[0.45rem]">
					{#each row.parts as part, i (part.key)}
						<li
							class="grid grid-cols-[minmax(0,1fr)_minmax(4rem,35%)_4.75rem] items-center gap-[0.7rem] text-[0.85rem]"
							style:--i={i}
						>
							<span>{PARTS[part.key]?.() ?? part.key}</span>
							<!-- As long as the part counts, filled as far as the channel gets. -->
							<span aria-hidden="true">
								<span
									class="block h-[0.4rem] min-w-[4px] overflow-hidden rounded-full bg-line"
									style:width="{part.most}%"
									><i
										class="block h-full rounded-full bg-accent motion-safe:animate-[nm-score-fill_700ms_calc(var(--i,0)*60ms)_cubic-bezier(0.2,0.9,0.25,1)_backwards]"
										style:width="{Math.min(1, part.value) * 100}%"
									></i></span
								>
							</span>
							<small class="text-right text-[0.8rem] tabular-nums whitespace-nowrap text-muted">
								{m.nmScorePoints({
									points: Math.round(part.points),
									most: Math.round(part.most)
								})}
							</small>
						</li>
					{/each}
				</ul>
			</div>
		{/each}
	</div>
</section>

<style>
	@keyframes -global-nm-score-fill {
		from {
			width: 0;
		}
	}
</style>
