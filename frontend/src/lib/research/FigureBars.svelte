<script lang="ts">
	/** One value per row. Choosing a row compares all others with it. */
	import { m } from '../paraglide/messages.js';
	import { shareOf, written, type PaperFigure } from './figures.js';

	let { figure, locale }: { figure: PaperFigure; locale: string } = $props();

	const values = $derived(figure.series[0].values);
	let base = $state<number>();

	/** "×2.4" is that many times the chosen row, "÷2.4" that part of it. */
	function times(value: number): string {
		const factor = base === undefined ? 1 : value / values[base];
		const number = new Intl.NumberFormat(locale, { maximumSignificantDigits: 3 });
		return factor < 1 ? `÷${number.format(1 / factor)}` : `×${number.format(factor)}`;
	}
</script>

<ul class={[base !== undefined && 'is-compared']}>
	{#each figure.labels as label, i (label)}
		<li>
			<button
				type="button"
				aria-pressed={base === i}
				onclick={() => (base = base === i ? undefined : i)}
			>
				<span class="name" lang="en">
					{label}
					{#if figure.meaning}<small>{figure.meaning[i]}</small>{/if}
				</span>
				<span class="lane" aria-hidden="true">
					<span
						class="bar"
						style:width="{shareOf(figure, values[i]) * 100}%"
						style:animation-delay="{i * 18}ms"
					></span>
					{#if base !== undefined && base !== i}
						<span class="reference" style:left="{shareOf(figure, values[base]) * 100}%"></span>
					{/if}
				</span>
				<span class="value">
					{written(figure, values[i], locale)}
					{#if base !== undefined && base !== i}<small>{times(values[i])}</small>{/if}
				</span>
			</button>
		</li>
	{/each}
</ul>
<p class="hint" role="status">
	{base === undefined
		? m.researchRowCompare()
		: m.researchRowCompared({
				label: figure.labels[base],
				value: written(figure, values[base], locale)
			})}
</p>

<style>
	button {
		display: grid;
		width: 100%;
		min-height: 2.75rem;
		grid-template-columns: 8.5rem minmax(0, 1fr) 5rem;
		align-items: stretch;
		gap: 0.75rem;
		border-radius: 0.6rem;
		padding-inline: 0.5rem;
		text-align: left;
		font-size: 0.9rem;
	}
	button:hover {
		background: var(--bg-2);
	}
	button:focus-visible {
		outline-offset: -2px;
	}
	.name,
	.value {
		align-self: center;
		font-weight: 600;
		line-height: 1.25;
		color: var(--strong);
	}
	small {
		display: block;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--muted);
	}
	.lane {
		position: relative;
		display: flex;
		align-items: center;
	}
	.bar {
		height: 1.1rem;
		min-width: 2px;
		border-radius: 0 4px 4px 0;
		background: var(--nm-c1);
		transform-origin: 0 50%;
		transition: opacity 150ms ease;
	}
	/* While comparing, the chosen bar keeps its full colour. */
	.is-compared button:not([aria-pressed='true']) .bar {
		opacity: 0.5;
	}
	button[aria-pressed='true'] {
		background: var(--accent-soft);
	}
	.reference {
		position: absolute;
		inset-block: 0;
		border-left: 1.5px dashed var(--muted);
	}
	.value {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.hint {
		margin-top: 0.6rem;
		padding-inline: 0.5rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	@media (max-width: 40rem) {
		button {
			grid-template-columns: 6.25rem minmax(0, 1fr) 3.9rem;
			gap: 0.5rem;
			padding-inline: 0.35rem;
			font-size: 0.85rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.bar {
			animation: grow 250ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bar {
			transition: none;
		}
	}
	@keyframes grow {
		from {
			transform: scaleX(0);
		}
	}
</style>
