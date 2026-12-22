<script lang="ts">
	/** Two values per row on one scale: the distance between the dots is what matters. */
	import { shareOf, ticksOf, written, type PaperFigure } from './figures.js';

	let { figure, locale }: { figure: PaperFigure; locale: string } = $props();

	const at = (value: number) => `${shareOf(figure, value) * 100}%`;
	const ends = $derived.by(() => {
		const ticks = ticksOf(figure);
		return [ticks[0], ticks[2], ticks[4]];
	});
</script>

<div class="pairs">
	<div class="row head">
		<span></span>
		<span class="scale" aria-hidden="true">
			{#each ends as end (end)}<span>{written(figure, end, locale)}</span>{/each}
		</span>
		{#each figure.series as series, k (series.name)}
			<span class="number key" lang="en"><i class="dot is-{k}"></i>{series.name}</span>
		{/each}
	</div>
	<ul>
		{#each figure.labels as label, i (label)}
			{const [first, second] = $derived(figure.series.map((series) => series.values[i]))}
			<li class="row">
				<span class="name" lang="en">
					{label}
					{#if figure.meaning}<small>{figure.meaning[i]}</small>{/if}
				</span>
				<span class="lane" aria-hidden="true">
					<span
						class="between"
						style:left={at(Math.min(first, second))}
						style:right="calc(100% - {at(Math.max(first, second))})"
					></span>
					<!-- The first series lies on top where both values are the same. -->
					<i class="dot is-1" style:left={at(second)}></i>
					<i class="dot is-0" style:left={at(first)}></i>
				</span>
				{#each figure.series as series, k (series.name)}
					<span class="number">
						<i class="dot is-{k}" aria-hidden="true"></i>
						<span class="sr-only" lang="en">{series.name}:</span>
						{written(figure, series.values[i], locale)}
					</span>
				{/each}
			</li>
		{/each}
	</ul>
</div>

<style>
	.row {
		display: grid;
		grid-template-columns: 11rem minmax(0, 1fr) 5.5rem 5.5rem;
		align-items: center;
		gap: 0 1.1rem;
		border-top: 1px solid var(--line);
		padding: 0.6rem 0.5rem;
		font-size: 0.9rem;
	}
	.head {
		border-top: 0;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.name {
		font-weight: 600;
		line-height: 1.3;
		color: var(--strong);
	}
	small {
		display: block;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--muted);
	}
	.scale {
		display: flex;
		justify-content: space-between;
		font-variant-numeric: tabular-nums;
	}
	.lane {
		position: relative;
		height: 1.5rem;
		/* Both ends and the middle of the scale. */
		background:
			linear-gradient(var(--line), var(--line)) 0 / 1px 100% no-repeat,
			linear-gradient(var(--line), var(--line)) 50% / 1px 100% no-repeat,
			linear-gradient(var(--line), var(--line)) 100% / 1px 100% no-repeat;
	}
	.between {
		position: absolute;
		top: calc(50% - 1px);
		height: 2px;
		background: var(--muted);
	}
	.dot {
		width: 0.8rem;
		height: 0.8rem;
		flex: none;
		border-radius: 50%;
		background: var(--nm-c1);
	}
	.dot.is-1 {
		background: var(--nm-c2);
	}
	.lane .dot {
		position: absolute;
		top: calc(50% - 0.4rem);
		margin-left: -0.4rem;
		box-shadow: 0 0 0 2px var(--card);
	}
	.number {
		font-weight: 600;
		color: var(--strong);
		font-variant-numeric: tabular-nums;
	}
	.number .dot {
		display: none;
	}
	.key {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-weight: 700;
		line-height: 1.2;
	}
	.key .dot {
		display: block;
	}
	@media (max-width: 40rem) {
		.row {
			grid-template-columns: auto minmax(0, 1fr);
			gap: 0.35rem 1rem;
		}
		.row:not(.head) {
			grid-template-columns: minmax(0, 1fr) auto auto;
		}
		.lane,
		.scale {
			grid-column: 1 / -1;
			order: 3;
		}
		.number {
			display: flex;
			align-items: center;
			gap: 0.35rem;
		}
		.number .dot {
			display: block;
			width: 0.6rem;
			height: 0.6rem;
		}
		.head > span:first-child {
			display: none;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.lane .dot {
			animation: pop 200ms ease-out backwards;
		}
	}
	@keyframes pop {
		from {
			opacity: 0;
			transform: scale(0.4);
		}
	}
</style>
