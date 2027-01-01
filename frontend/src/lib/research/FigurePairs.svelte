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

<div>
	<div
		class="grid grid-cols-[11rem_minmax(0,1fr)_5.5rem_5.5rem] items-center gap-x-[1.1rem] px-2 py-[0.6rem] text-[0.8rem] text-muted max-[40rem]:grid-cols-[auto_minmax(0,1fr)] max-[40rem]:gap-x-4 max-[40rem]:gap-y-[0.35rem] max-[40rem]:[&>span:first-child]:hidden"
	>
		<span></span>
		<span
			class="flex justify-between tabular-nums max-[40rem]:col-span-full max-[40rem]:order-3"
			aria-hidden="true"
		>
			{#each ends as end (end)}<span>{written(figure, end, locale)}</span>{/each}
		</span>
		{#each figure.series as series, k (series.name)}
			<span
				class="flex items-center gap-[0.4rem] font-bold leading-[1.2] text-strong tabular-nums"
				lang="en"
				><i
					class={[
						'block size-[0.8rem] flex-none rounded-full',
						k === 0 ? 'bg-[var(--nm-c1)]' : 'bg-[var(--nm-c2)]'
					]}
				></i>{series.name}</span
			>
		{/each}
	</div>
	<ul>
		{#each figure.labels as label, i (label)}
			{const [first, second] = $derived(figure.series.map((series) => series.values[i]))}
			<li
				class="grid grid-cols-[11rem_minmax(0,1fr)_5.5rem_5.5rem] items-center gap-x-[1.1rem] border-t border-line px-2 py-[0.6rem] text-[0.9rem] max-[40rem]:grid-cols-[minmax(0,1fr)_auto_auto] max-[40rem]:gap-x-4 max-[40rem]:gap-y-[0.35rem]"
			>
				<span class="font-semibold leading-[1.3] text-strong" lang="en">
					{label}
					{#if figure.meaning}<small class="block text-xs font-medium text-muted"
							>{figure.meaning[i]}</small
						>{/if}
				</span>
				<span
					class="relative h-6 max-[40rem]:col-span-full max-[40rem]:order-3 [background:linear-gradient(var(--line),var(--line))_0_/_1px_100%_no-repeat,linear-gradient(var(--line),var(--line))_50%_/_1px_100%_no-repeat,linear-gradient(var(--line),var(--line))_100%_/_1px_100%_no-repeat]"
					aria-hidden="true"
				>
					<span
						class="absolute top-[calc(50%_-_1px)] h-0.5 bg-muted"
						style:left={at(Math.min(first, second))}
						style:right="calc(100% - {at(Math.max(first, second))})"
					></span>
					<!-- The first series lies on top where both values are the same. -->
					<i
						class="absolute top-[calc(50%_-_0.4rem)] -ml-[0.4rem] size-[0.8rem] flex-none rounded-full bg-[var(--nm-c2)] shadow-[0_0_0_2px_var(--card)] motion-safe:animate-[pop_200ms_ease-out_backwards]"
						style:left={at(second)}
					></i>
					<i
						class="absolute top-[calc(50%_-_0.4rem)] -ml-[0.4rem] size-[0.8rem] flex-none rounded-full bg-[var(--nm-c1)] shadow-[0_0_0_2px_var(--card)] motion-safe:animate-[pop_200ms_ease-out_backwards]"
						style:left={at(first)}
					></i>
				</span>
				{#each figure.series as series, k (series.name)}
					<span
						class="flex items-center gap-[0.35rem] font-semibold text-strong tabular-nums max-[40rem]:gap-[0.35rem]"
					>
						<i
							class={[
								'hidden size-[0.8rem] flex-none rounded-full max-[40rem]:block max-[40rem]:size-[0.6rem]',
								k === 0 ? 'bg-[var(--nm-c1)]' : 'bg-[var(--nm-c2)]'
							]}
							aria-hidden="true"
						></i>
						<span class="sr-only" lang="en">{series.name}:</span>
						{written(figure, series.values[i], locale)}
					</span>
				{/each}
			</li>
		{/each}
	</ul>
</div>

<style>
	@keyframes -global-pop {
		from {
			opacity: 0;
			transform: scale(0.4);
		}
	}
</style>
