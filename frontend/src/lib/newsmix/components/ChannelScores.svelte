<script lang="ts">
	/** The two audience scores for a channel, with the parts that carry them. */
	import { m } from '#lib/paraglide/messages.js';
	import CountUp from '#lib/CountUp.svelte';
	import type { AudienceScore } from '#lib/newsmix/scores.js';

	interface Props {
		advertiser: AudienceScore;
		osint: AudienceScore;
	}
	let { advertiser, osint }: Props = $props();

	const PART_LABELS: Record<string, () => string> = {
		audience: m.nmSubscribers,
		reach: m.nmEngErr,
		interaction: m.nmEngEr,
		reach24: m.nmEngErr24,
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
	const rows = $derived([
		{ key: 'advertiser', label: m.nmScoreAdvertisers(), score: advertiser, tone: 'var(--nm-c3)' },
		{ key: 'osint', label: m.nmScoreOsint(), score: osint, tone: 'var(--nm-c2)' }
	]);
</script>

<section class="tg-panel p-4 sm:p-5" aria-labelledby="nm-scores">
	<h2 id="nm-scores" class="nm-section-title">{m.nmScoresTitle()}</h2>
	<p class="mt-1 text-xs text-base-content/60">{m.nmScoresText()}</p>
	<div class="mt-4 grid gap-3 sm:grid-cols-2">
		{#each rows as row, i (row.key)}
			<div class="rounded-lg bg-base-200 p-3" style:--delay="{i * 140}ms">
				<div class="flex items-baseline justify-between gap-2">
					<span class="min-w-0 truncate text-sm font-semibold">{row.label}</span>
					<span class="shrink-0 text-2xl font-extrabold tabular-nums" style:color={row.tone}>
						<CountUp value={row.score.score} /><span
							class="text-xs font-semibold text-base-content/50">/100</span
						>
					</span>
				</div>
				<div
					class="mt-1 h-1.5 overflow-hidden rounded-full bg-base-300"
					role="img"
					aria-label="{row.label}: {row.score.score} / 100"
				>
					<div
						class="nm-score-bar h-full rounded-full"
						style:width="{row.score.score}%"
						style:background={row.tone}
					></div>
				</div>
				{#if row.score.parts.length}
					<ul class="mt-2 flex flex-wrap gap-1">
						{#each row.score.parts as part (part.key)}
							<li class="badge gap-1 badge-xs">
								{PART_LABELS[part.key]?.() ?? part.key}
								<span class="tabular-nums opacity-60">{Math.round(part.value * 100)}</span>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		{/each}
	</div>
</section>

<style>
	/* The bar fills from zero to its score, a beat after the first one starts. */
	.nm-score-bar {
		animation: nm-score-fill 700ms cubic-bezier(0.2, 0.9, 0.25, 1) backwards;
		animation-delay: var(--delay, 0ms);
	}
	@keyframes nm-score-fill {
		from {
			width: 0%;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.nm-score-bar {
			animation: none;
		}
	}
</style>
