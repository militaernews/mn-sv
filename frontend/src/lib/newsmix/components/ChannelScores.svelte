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

<section class="mn-panel nm-panel" aria-labelledby="nm-scores">
	<h2 id="nm-scores">{m.nmScoresTitle()}</h2>
	<p class="nm-panel-note">{m.nmScoresHow()}</p>
	<div class="pair">
		{#each rows as row (row.id)}
			<div>
				<h3>{row.title}</h3>
				<p class="total">
					<b><CountUp value={row.total} /></b><span>/100</span>
				</p>
				<span class="bar" aria-hidden="true"><i style:width="{row.total}%"></i></span>
				<ul>
					{#each row.parts as part, i (part.key)}
						<li style:--i={i}>
							<span>{PARTS[part.key]?.() ?? part.key}</span>
							<!-- As long as the part counts, filled as far as the channel gets. -->
							<span class="gauge" aria-hidden="true">
								<span style:width="{part.most}%"
									><i style:width="{Math.min(1, part.value) * 100}%"></i></span
								>
							</span>
							<small>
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
	.pair {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr));
		gap: 1.5rem 2.5rem;
		margin-top: 1rem;
	}
	h3 {
		font-size: 0.925rem;
		font-weight: 700;
		color: var(--strong);
	}
	.total b {
		font-size: 2rem;
		font-weight: 800;
		line-height: 1.2;
		color: var(--strong);
	}
	.total span {
		font-size: 0.875rem;
		color: var(--muted);
	}
	.bar {
		display: block;
		height: 0.6rem;
		overflow: hidden;
		border-radius: 999px;
		background: var(--line);
	}
	i {
		display: block;
		height: 100%;
		border-radius: 999px;
		background: var(--accent);
	}
	ul {
		display: grid;
		gap: 0.45rem;
		margin-top: 0.9rem;
	}
	li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(4rem, 35%) 4.75rem;
		align-items: center;
		gap: 0.7rem;
		font-size: 0.85rem;
	}
	.gauge > span {
		display: block;
		height: 0.4rem;
		min-width: 4px;
		overflow: hidden;
		border-radius: 999px;
		background: var(--line);
	}
	small {
		text-align: right;
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		color: var(--muted);
	}
	@media (prefers-reduced-motion: no-preference) {
		i {
			animation: fill 700ms calc(var(--i, 0) * 60ms) cubic-bezier(0.2, 0.9, 0.25, 1) backwards;
		}
	}
	@keyframes fill {
		from {
			width: 0;
		}
	}
</style>
