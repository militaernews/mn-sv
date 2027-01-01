<script lang="ts">
	/** What each level contains, as a list to tick. The bar on top answers at once with the
	 *  lowest level that covers everything. */
	import type { Snippet } from 'svelte';
	import IconCheck from '~icons/lucide/check';
	import IconMinus from '~icons/lucide/minus';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { Plan } from '#lib/plans.js';
	import type { Lang } from '#lib/projects.js';
	import { EXTRA_NEEDS, OPEN_NEEDS, TOOL_NEEDS, type Need } from './needs.js';
	import { NEEDS, includes, type NeedId } from './planFit.js';

	let {
		needs = $bindable(),
		uses = $bindable(),
		limit,
		most,
		fit,
		lang,
		answer
	}: {
		needs: NeedId[];
		uses: number | null;
		/** Uses within 24 hours that Pro allows. */ limit: number;
		/** The last stop of the slider. */ most: number;
		fit: Plan | null;
		lang: Lang;
		/** The sentence in the bar. */ answer: Snippet;
	} = $props();

	const LEVELS: { id: Plan; name: () => string }[] = [
		{ id: 'free', name: m.pricingNoPass },
		{ id: 'pro', name: m.planPro },
		{ id: 'max', name: m.planMax }
	];
	/** Where the handle rests before somebody moves it. */
	const START = 5;

	const groups = $derived([
		{ id: 'tools', title: m.navTools(), rows: TOOL_NEEDS },
		{ id: 'extras', title: m.pricingExtras(), rows: EXTRA_NEEDS },
		{ id: 'open', title: m.pricingEveryone(), rows: OPEN_NEEDS }
	]);

	const shown = $derived(uses ?? START);
	const amount = $derived(
		shown >= most ? m.pricingUsesMore({ count: most }) : shown.toLocaleString(localeState.value)
	);
	/** The level the chosen number of uses needs. */
	const usesLevel = $derived<Plan>(shown > limit ? 'max' : 'pro');

	const levelName = (level: Plan) => (level === 'max' ? m.planMax() : m.planPro());
	const place = (need: Need) => need.where ?? need.tool?.text[lang].name;
</script>

<div
	class={[
		'[--column:5.75rem] [--slot:0] [--lit:0] @container rounded-[1.375rem] border border-line bg-card',
		fit && '[--lit:1]',
		fit === 'pro' && '[--slot:1]',
		fit === 'free' && '[--slot:2]'
	]}
	data-fit={fit}
>
	<div
		class="sticky top-[var(--site-header)] z-10 [container-type:scroll-state] [@media(max-height:30rem)]:static"
	>
		<div
			class={[
				'relative flex min-h-15 items-center overflow-clip rounded-t-[1.3rem] border-b border-line bg-glass px-3 py-[0.4rem] pl-4 backdrop-blur-[14px] [@container_scroll-state(stuck:_top)]:rounded-none',
				'@min-[36rem]:pr-0 @min-[36rem]:before:absolute @min-[36rem]:before:inset-y-0 @min-[36rem]:before:right-0 @min-[36rem]:before:w-[var(--column)] @min-[36rem]:before:bg-[color-mix(in_srgb,var(--accent)_15%,transparent)] @min-[36rem]:before:opacity-[var(--lit)] @min-[36rem]:before:translate-x-[calc(var(--slot)*-100%)]',
				"@min-[36rem]:before:pointer-events-none @min-[36rem]:before:content-[''] @min-[36rem]:before:transition-[opacity,translate] @min-[36rem]:before:duration-200 @min-[36rem]:before:ease-[cubic-bezier(0.22,1,0.36,1)] @min-[36rem]:motion-reduce:before:transition-none"
			]}
		>
			<div class="min-w-0 flex-1">{@render answer()}</div>
			{#each LEVELS as level (level.id)}
				<span
					class={[
						'hidden @min-[36rem]:grid @min-[36rem]:w-[var(--column)] @min-[36rem]:flex-none @min-[36rem]:place-items-center @min-[36rem]:self-stretch @min-[36rem]:-my-[0.4rem] @min-[36rem]:text-center @min-[36rem]:font-extrabold @min-[36rem]:transition-colors @min-[36rem]:duration-200 @min-[36rem]:motion-reduce:transition-none',
						level.id === fit ? '@min-[36rem]:text-accent' : '@min-[36rem]:text-strong'
					]}
					data-level={level.id}
					aria-hidden="true">{level.name()}</span
				>
			{/each}
		</div>
	</div>

	<table
		class={[
			'relative w-full overflow-clip rounded-b-[1.3rem] border-separate border-spacing-0',
			'@min-[36rem]:before:absolute @min-[36rem]:before:inset-y-0 @min-[36rem]:before:right-0 @min-[36rem]:before:w-[var(--column)] @min-[36rem]:before:bg-[color-mix(in_srgb,var(--accent)_15%,transparent)] @min-[36rem]:before:opacity-[var(--lit)] @min-[36rem]:before:translate-x-[calc(var(--slot)*-100%)]',
			"@min-[36rem]:before:pointer-events-none @min-[36rem]:before:content-[''] @min-[36rem]:before:transition-[opacity,translate] @min-[36rem]:before:duration-200 @min-[36rem]:before:ease-[cubic-bezier(0.22,1,0.36,1)] @min-[36rem]:motion-reduce:before:transition-none"
		]}
	>
		<caption class="sr-only">{m.homeTaskLabel()}</caption>
		<thead class="sr-only">
			<tr>
				<th scope="col">{m.homeTaskLabel()}</th>
				{#each LEVELS as level (level.id)}
					<th scope="col">{level.name()}</th>
				{/each}
				<th scope="col">{m.pricingLevel()}</th>
			</tr>
		</thead>
		{#each groups as group (group.id)}
			<tbody>
				<tr>
					<th
						scope="rowgroup"
						colspan="5"
						class="px-4 pt-[1.1rem] pb-[0.35rem] text-left text-xs font-extrabold tracking-[0.06em] uppercase text-muted"
					>
						{group.title}
					</th>
				</tr>
				{#each group.rows as need, rowIndex (need.id)}
					{const level = $derived<Plan>(NEEDS[need.id])}
					{const on = needs.includes(need.id)}
					<tr
						class={[
							'[&>*]:transition-colors [&>*]:duration-200 [&>*]:motion-reduce:transition-none',
							rowIndex > 0 && '[&>*]:border-t [&>*]:border-line',
							on && '[&>*]:bg-accent-soft'
						]}
					>
						<th scope="row" class="p-0 text-left font-normal">
							<label
								for="need-{need.id}"
								class="flex min-h-14 cursor-pointer items-center gap-3 px-2 py-[0.45rem] pl-4"
							>
								<input
									id="need-{need.id}"
									type="checkbox"
									class="checkbox checkbox-primary [--size:1.375rem] [--radius-selector:0.4rem]"
									value={need.id}
									bind:group={needs}
								/>
								{#if need.icon}
									<span
										class="grid size-8 flex-none place-items-center rounded-[0.55rem] bg-accent-soft text-accent"
										><need.icon class="size-4.5" aria-hidden="true" /></span
									>
								{:else if need.tool?.image}
									<img
										src={need.tool.image}
										alt=""
										width="32"
										height="32"
										class="grid size-8 flex-none place-items-center rounded-[0.55rem]"
									/>
								{/if}
								<span
									class="min-w-0 hyphens-auto text-[0.9375rem] font-bold leading-[1.3] text-strong [overflow-wrap:anywhere]"
								>
									{need.label()}
									<small class="block text-[0.8125rem] font-normal text-muted">{place(need)}</small>
								</span>
							</label>
						</th>
						{#each LEVELS as column (column.id)}
							<td
								class={[
									'hidden @min-[36rem]:table-cell @min-[36rem]:w-[var(--column)] @min-[36rem]:px-1 @min-[36rem]:text-center @min-[36rem]:align-middle @min-[36rem]:text-[0.8125rem] @min-[36rem]:font-bold @min-[36rem]:text-ink',
									on && '@min-[36rem]:bg-accent-soft'
								]}
								data-level={column.id}
							>
								{#if includes(column.id, level)}
									<IconCheck class="inline-block size-[1.125rem] text-accent" aria-hidden="true" />
									<span class="sr-only">{m.pricingIncluded()}</span>
								{:else}
									<IconMinus
										class="inline-block size-[1.125rem] text-[color:color-mix(in_srgb,var(--muted)_55%,transparent)]"
										aria-hidden="true"
									/>
									<span class="sr-only">{m.pricingNotIncluded()}</span>
								{/if}
							</td>
						{/each}
						<td class={['w-[1%] pr-3 text-right @min-[36rem]:hidden', on && 'bg-accent-soft']}>
							{#if level === 'free'}
								<IconCheck
									class="mr-3 inline-block size-[1.125rem] text-accent"
									aria-hidden="true"
								/>
								<span class="sr-only">{m.pricingFree()}</span>
							{:else}
								<span
									class={[
										'inline-block whitespace-nowrap rounded-full border px-[0.6rem] py-[0.1rem] text-[0.8125rem] font-bold transition-[background-color,border-color,color] duration-200 motion-reduce:transition-none',
										level === 'max'
											? 'border-accent bg-accent text-accent-ink'
											: 'border-[color:color-mix(in_srgb,var(--accent)_45%,transparent)] text-accent'
									]}
									data-level={level}>{levelName(level)}</span
								>
							{/if}
						</td>
					</tr>
				{/each}

				{#if group.id === 'tools'}
					<tr
						class={[
							'[&>*]:border-t [&>*]:border-line [&>*]:transition-colors [&>*]:duration-200 [&>*]:motion-reduce:transition-none',
							uses !== null && '[&>*]:bg-accent-soft'
						]}
					>
						<th scope="row" class="p-0 text-left font-normal">
							<div
								class="grid grid-cols-[1fr_auto] items-baseline px-2 pt-[0.7rem] pb-3 pl-4 @min-[36rem]:pr-5"
							>
								<label for="pricing-uses" class="text-[0.9375rem] font-bold text-strong"
									>{m.pricingUses()}</label
								>
								<output
									for="pricing-uses"
									class={[
										'text-[1.125rem] font-extrabold tabular-nums',
										uses === null ? 'text-muted' : 'text-strong'
									]}
								>
									{amount}
								</output>
								<div
									class="relative col-span-full [--handle:1.625rem]"
									style:--at={(shown - 1) / (most - 1)}
								>
									<div
										class="pointer-events-none absolute inset-x-0 top-[calc(50%_-_0.25rem)] h-2 rounded-full bg-[linear-gradient(to_right,var(--accent)_calc(var(--handle)/2_+_var(--at)*(100%_-_var(--handle))),var(--line)_0)]"
									></div>
									<input
										id="pricing-uses"
										type="range"
										min="1"
										max={most}
										value={shown}
										aria-valuetext={amount}
										oninput={(event) => (uses = event.currentTarget.valueAsNumber)}
										onclick={(event) => (uses = event.currentTarget.valueAsNumber)}
										class="relative m-0 block h-11 w-full cursor-pointer appearance-none rounded-lg bg-transparent focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-accent [&::-moz-range-thumb]:box-border [&::-moz-range-thumb]:size-[1.625rem] [&::-moz-range-thumb]:cursor-grab [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-card [&::-moz-range-thumb]:bg-accent [&::-moz-range-thumb]:shadow-[0_0_0_1px_var(--accent)] [&::-moz-range-track]:h-full [&::-moz-range-track]:bg-transparent [&::-webkit-slider-runnable-track]:h-full [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-thumb]:mt-[0.5625rem] [&::-webkit-slider-thumb]:size-[1.625rem] [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-card [&::-webkit-slider-thumb]:bg-accent [&::-webkit-slider-thumb]:shadow-[0_0_0_1px_var(--accent)] active:[&::-moz-range-thumb]:cursor-grabbing active:[&::-webkit-slider-thumb]:cursor-grabbing"
									/>
								</div>
								<div
									class="col-span-full flex gap-1 px-[0.8125rem] text-xs font-bold text-muted"
									aria-hidden="true"
									style:--edge={(limit - 0.5) / (most - 1)}
									data-level={usesLevel}
								>
									<span
										class={[
											'w-[calc(var(--edge)*100%)] flex-none overflow-hidden rounded-[2px] border-t-[3px] pt-[0.2rem] text-ellipsis whitespace-nowrap transition-[border-color,color] duration-200 motion-reduce:transition-none',
											usesLevel === 'pro' ? 'border-accent text-accent' : 'border-line'
										]}>{m.planPro()} · {m.pricingUpTo({ limit })}</span
									>
									<span
										class={[
											'flex-1 overflow-hidden rounded-[2px] border-t-[3px] pt-[0.2rem] text-ellipsis whitespace-nowrap transition-[border-color,color] duration-200 motion-reduce:transition-none',
											usesLevel === 'max' ? 'border-accent text-accent' : 'border-line'
										]}>{m.planMax()}</span
									>
								</div>
							</div>
						</th>
						<td
							class="hidden @min-[36rem]:table-cell @min-[36rem]:w-[var(--column)] @min-[36rem]:px-1 @min-[36rem]:text-center @min-[36rem]:align-middle @min-[36rem]:text-[0.8125rem] @min-[36rem]:font-bold @min-[36rem]:text-ink"
						>
							<IconMinus
								class="inline-block size-[1.125rem] text-[color:color-mix(in_srgb,var(--muted)_55%,transparent)]"
								aria-hidden="true"
							/>
							<span class="sr-only">{m.pricingNotIncluded()}</span>
						</td>
						<td
							class={[
								'hidden @min-[36rem]:table-cell @min-[36rem]:w-[var(--column)] @min-[36rem]:px-1 @min-[36rem]:text-center @min-[36rem]:align-middle @min-[36rem]:text-[0.8125rem] @min-[36rem]:font-bold',
								shown > limit
									? '@min-[36rem]:text-muted @min-[36rem]:line-through'
									: '@min-[36rem]:text-ink'
							]}
							data-level="pro"
						>
							{m.pricingUpTo({ limit })}
						</td>
						<td
							class="hidden @min-[36rem]:table-cell @min-[36rem]:w-[var(--column)] @min-[36rem]:px-1 @min-[36rem]:text-center @min-[36rem]:align-middle @min-[36rem]:text-[0.8125rem] @min-[36rem]:font-bold @min-[36rem]:text-ink"
							data-level="max">{m.profileUnlimited()}</td
						>
						<td class="w-[1%] pr-3 text-right @min-[36rem]:hidden">
							<span
								class={[
									'inline-block whitespace-nowrap rounded-full border px-[0.6rem] py-[0.1rem] text-[0.8125rem] font-bold transition-[background-color,border-color,color] duration-200 motion-reduce:transition-none',
									usesLevel === 'max'
										? 'border-accent bg-accent text-accent-ink'
										: 'border-[color:color-mix(in_srgb,var(--accent)_45%,transparent)] text-accent'
								]}
								data-level={usesLevel}>{levelName(usesLevel)}</span
							>
						</td>
					</tr>
				{/if}
			</tbody>
		{/each}
	</table>
</div>
