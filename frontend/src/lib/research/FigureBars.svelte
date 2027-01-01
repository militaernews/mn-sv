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

<ul>
	{#each figure.labels as label, i (label)}
		<li>
			<button
				type="button"
				class="grid min-h-11 w-full grid-cols-[8.5rem_minmax(0,1fr)_5rem] items-stretch gap-3 rounded-[0.6rem] px-2 text-left text-[0.9rem] hover:bg-page-2 focus-visible:outline-offset-[-2px] aria-pressed:bg-accent-soft max-[40rem]:grid-cols-[6.25rem_minmax(0,1fr)_3.9rem] max-[40rem]:gap-2 max-[40rem]:px-[0.35rem] max-[40rem]:text-[0.85rem]"
				aria-pressed={base === i}
				onclick={() => (base = base === i ? undefined : i)}
			>
				<span class="self-center font-semibold leading-[1.25] text-strong" lang="en">
					{label}
					{#if figure.meaning}<small class="block text-xs font-medium text-muted"
							>{figure.meaning[i]}</small
						>{/if}
				</span>
				<span class="relative flex items-center" aria-hidden="true">
					<span
						class={[
							'h-[1.1rem] min-w-[2px] origin-left rounded-r-[4px] bg-[var(--nm-c1)] transition-opacity duration-150 motion-safe:animate-[grow_250ms_cubic-bezier(0.22,1,0.36,1)_backwards] motion-reduce:transition-none',
							base !== undefined && base !== i && 'opacity-50'
						]}
						style:width="{shareOf(figure, values[i]) * 100}%"
						style:animation-delay="{i * 18}ms"
					></span>
					{#if base !== undefined && base !== i}
						<span
							class="absolute inset-y-0 border-l-[1.5px] border-dashed border-muted"
							style:left="{shareOf(figure, values[base]) * 100}%"
						></span>
					{/if}
				</span>
				<span class="self-center text-right font-semibold leading-[1.25] text-strong tabular-nums">
					{written(figure, values[i], locale)}
					{#if base !== undefined && base !== i}<small class="block text-xs font-medium text-muted"
							>{times(values[i])}</small
						>{/if}
				</span>
			</button>
		</li>
	{/each}
</ul>
<p class="mt-[0.6rem] px-2 text-[0.8rem] text-muted" role="status">
	{base === undefined
		? m.researchRowCompare()
		: m.researchRowCompared({
				label: figure.labels[base],
				value: written(figure, values[base], locale)
			})}
</p>

<style>
	@keyframes -global-grow {
		from {
			transform: scaleX(0);
		}
	}
</style>
