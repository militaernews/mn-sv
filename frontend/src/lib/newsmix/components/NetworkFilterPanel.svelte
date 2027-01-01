<script lang="ts">
	/** Which channels and links the map shows, and what size and colour of a bubble mean. Every
	 *  choice works at once, so its effect can be watched on the map. */
	import IconX from '~icons/lucide/x';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import FilterChips from '#lib/FilterChips.svelte';
	import Slider from '#lib/Slider.svelte';
	import { categoryLabel, isCategory } from '#lib/newsmix/analysis.js';
	import { compact, full } from '#lib/newsmix/format.js';
	import { languageLabel } from '#lib/newsmix/languages.js';
	import { SUBSCRIBER_STEPS } from '#lib/newsmix/networkFilter.js';
	import type { NetworkState } from '#lib/newsmix/networkState.svelte.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import { RELIABILITY_SCORES, scoreColor } from '#lib/newsmix/reliability.js';

	let { net, onclose }: { net: NetworkState; onclose: () => void } = $props();

	const uid = $props.id();
	const locale = $derived(localeState.value);
	const n = (value: number) => full(value, locale);
	const toggle = (list: string[], value: string) =>
		list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value];
	/** Long lists start short; what is chosen is always there. */
	let opened = $state<Record<string, boolean>>({});
	const FEW = 8;

	const kinds = $derived([
		{
			key: 'regions' as const,
			title: m.nmNetRegion(),
			list: net.facets.regions,
			label: (value: string) => `${regionFlag(value) ?? ''} ${regionName(value, locale)}`.trim()
		},
		{
			key: 'categories' as const,
			title: m.nmCategory(),
			list: net.facets.categories,
			label: (value: string) => (isCategory(value) ? categoryLabel(value) : value)
		},
		{
			key: 'languages' as const,
			title: m.nmFilterLanguage(),
			list: net.facets.languages,
			label: (value: string) => languageLabel(value, locale)
		}
	]);
	const step = $derived(Math.max(0, net.steps.indexOf(net.least)));
	const sizes = $derived([
		{ id: 'subscribers' as const, label: m.nmSubscribers() },
		{ id: 'influence' as const, label: m.nmNetInfluence() }
	]);
	const colors = $derived([
		{ id: 'community' as const, label: m.nmNetCommunity() },
		{ id: 'region' as const, label: m.nmNetRegion() },
		{ id: 'reliability' as const, label: m.nmReliability() }
	]);

	const pickClass =
		'inline-flex min-h-9 items-center gap-[0.4rem] rounded-full border border-line px-3 text-[0.8rem] font-semibold text-ink transition-[border-color,background-color] duration-150 ease-[ease] hover:border-accent aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-ink focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 pointer-coarse:min-h-11 motion-reduce:transition-none';
	const turnButton =
		'grid size-11 place-items-center rounded-full text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 motion-reduce:transition-none';
	const legendClass = 'text-[0.8rem] font-bold text-muted';
</script>

<div class="flow-root p-[0.7rem_0.5rem_0.4rem]" data-lead>
	<div class="flex float-right mt-[-0.65rem] mr-[-0.4rem] mb-[-0.35rem] ml-[0.25rem]">
		<button
			type="button"
			class={turnButton}
			aria-label={m.nmFilterDone()}
			title={m.nmFilterDone()}
			onclick={onclose}
		>
			<IconX class="size-5" aria-hidden="true" />
		</button>
	</div>
	<h2 class="text-[1.05rem] leading-[1.25] font-extrabold text-strong">{m.nmFilterTitle()}</h2>
	<p class="mt-[0.2rem] text-sm leading-[1.4] text-ink" aria-live="polite">
		{m.nmFilterShowing({ shown: n(net.shown.length), total: n(net.nodes.length) })} ·
		{m.nmNetLinksShown({ count: n(net.links.length) })}
	</p>
</div>

{#each kinds as kind (kind.key)}
	{#if kind.list.length > 1 || net.filters[kind.key].length}
		{const all = $derived(opened[kind.key] || kind.list.length <= FEW + 2)}
		<fieldset class="px-2 pt-[0.6rem] pb-[0.2rem]">
			<legend class={legendClass}>{kind.title}</legend>
			<div class="flex flex-wrap gap-[0.35rem] pt-[0.4rem]">
				{#each kind.list as facet, i (facet.value)}
					{const on = $derived(net.filters[kind.key].includes(facet.value))}
					{#if all || i < FEW || on}
						<button
							type="button"
							class={pickClass}
							aria-pressed={on}
							onclick={() => (net.filters[kind.key] = toggle(net.filters[kind.key], facet.value))}
						>
							{kind.label(facet.value)}
							<span class="tabular-nums opacity-70">{n(facet.count)}</span>
						</button>
					{/if}
				{/each}
				{#if !all}
					<button
						type="button"
						class="{pickClass} border-dashed text-accent"
						onclick={() => (opened[kind.key] = true)}
					>
						{m.nmNetMore({ count: n(kind.list.length - FEW) })}
					</button>
				{/if}
			</div>
		</fieldset>
	{/if}
{/each}

<fieldset class="px-2 pt-[0.6rem] pb-[0.2rem]">
	<legend class={legendClass}>{m.nmReliability()}</legend>
	<div class="flex flex-wrap gap-[0.35rem] pt-[0.4rem]">
		{#each RELIABILITY_SCORES as value (value)}
			<button
				type="button"
				class={pickClass}
				aria-pressed={net.filters.minReliability === value}
				aria-label="{m.nmReliability()} ≥ {value}"
				onclick={() =>
					(net.filters.minReliability = net.filters.minReliability === value ? 0 : value)}
			>
				<i class="size-[0.6rem] rounded-full bg-[var(--c)]" style:--c={scoreColor(value)}></i>≥ {value}
			</button>
		{/each}
	</div>
</fieldset>
<fieldset class="px-2 pt-[0.6rem] pb-[0.2rem]">
	<legend class={legendClass}>{m.nmSubscribers()}</legend>
	<div class="flex flex-wrap gap-[0.35rem] pt-[0.4rem]">
		{#each SUBSCRIBER_STEPS as value (value)}
			<button
				type="button"
				class={pickClass}
				aria-pressed={net.filters.minSubscribers === value}
				onclick={() => (net.filters.minSubscribers = value)}
			>
				{value ? `≥ ${compact(value, locale)}` : m.nmFilterAny()}
			</button>
		{/each}
	</div>
</fieldset>
<fieldset class="px-2 pt-[0.6rem] pb-[0.2rem]">
	<legend class={legendClass}>{m.nmFilterMore()}</legend>
	<div class="flex flex-wrap gap-[0.35rem] pt-[0.4rem]">
		<button
			type="button"
			class={pickClass}
			aria-pressed={net.filters.inFeeds}
			onclick={() => (net.filters.inFeeds = !net.filters.inFeeds)}>{m.nmFilterInFeeds()}</button
		>
		<button
			type="button"
			class={pickClass}
			aria-pressed={net.filters.official}
			onclick={() => (net.filters.official = !net.filters.official)}>{m.nmFilterOfficial()}</button
		>
	</div>
</fieldset>

{#if net.steps.length > 1}
	<div class="px-2 pt-[0.6rem] pb-[0.2rem]">
		<label class="flex justify-between text-[0.8rem] font-bold text-muted" for="{uid}-least">
			{m.nmNetMinWeight()}
			<strong class="tabular-nums text-strong">≥ {n(net.least)}</strong>
		</label>
		<Slider
			id="{uid}-least"
			max={net.steps.length - 1}
			valuetext={m.nmNetMinWeightValue({ count: n(net.least) })}
			bind:value={() => step, (value) => (net.least = net.steps[value] ?? 1)}
		/>
	</div>
{/if}

<h3 class="mt-[0.9rem] border-t border-line px-2 pt-[0.9rem] text-[0.95rem] font-[750] text-strong">
	{m.nmNetLook()}
</h3>
<div class="px-2 pt-[0.6rem] pb-[0.2rem]">
	<span class={legendClass}>{m.nmNetSize()}</span>
	<FilterChips
		small
		label={m.nmNetSize()}
		options={sizes}
		bind:value={() => net.size, (value) => (net.sizeChoice = value)}
	/>
</div>
<div class="px-2 pt-[0.6rem] pb-[0.2rem]">
	<span class={legendClass}>{m.nmNetColor()}</span>
	<FilterChips small label={m.nmNetColor()} options={colors} bind:value={net.color} />
</div>
