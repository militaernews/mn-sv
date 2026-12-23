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
</script>

<div class="lead" data-lead>
	<div class="turn">
		<button type="button" aria-label={m.nmFilterDone()} title={m.nmFilterDone()} onclick={onclose}>
			<IconX class="size-5" aria-hidden="true" />
		</button>
	</div>
	<h2>{m.nmFilterTitle()}</h2>
	<p aria-live="polite">
		{m.nmFilterShowing({ shown: n(net.shown.length), total: n(net.nodes.length) })} ·
		{m.nmNetLinksShown({ count: n(net.links.length) })}
	</p>
</div>

{#each kinds as kind (kind.key)}
	{#if kind.list.length > 1 || net.filters[kind.key].length}
		{const all = $derived(opened[kind.key] || kind.list.length <= FEW + 2)}
		<fieldset>
			<legend>{kind.title}</legend>
			<div class="picks">
				{#each kind.list as facet, i (facet.value)}
					{const on = $derived(net.filters[kind.key].includes(facet.value))}
					{#if all || i < FEW || on}
						<button
							type="button"
							class="pick"
							aria-pressed={on}
							onclick={() => (net.filters[kind.key] = toggle(net.filters[kind.key], facet.value))}
						>
							{kind.label(facet.value)}
							<span>{n(facet.count)}</span>
						</button>
					{/if}
				{/each}
				{#if !all}
					<button type="button" class="pick rest" onclick={() => (opened[kind.key] = true)}>
						{m.nmNetMore({ count: n(kind.list.length - FEW) })}
					</button>
				{/if}
			</div>
		</fieldset>
	{/if}
{/each}

<fieldset>
	<legend>{m.nmReliability()}</legend>
	<div class="picks">
		{#each RELIABILITY_SCORES as value (value)}
			<button
				type="button"
				class="pick"
				aria-pressed={net.filters.minReliability === value}
				aria-label="{m.nmReliability()} ≥ {value}"
				onclick={() =>
					(net.filters.minReliability = net.filters.minReliability === value ? 0 : value)}
			>
				<i style:--c={scoreColor(value)} aria-hidden="true"></i>≥ {value}
			</button>
		{/each}
	</div>
</fieldset>
<fieldset>
	<legend>{m.nmSubscribers()}</legend>
	<div class="picks">
		{#each SUBSCRIBER_STEPS as value (value)}
			<button
				type="button"
				class="pick"
				aria-pressed={net.filters.minSubscribers === value}
				onclick={() => (net.filters.minSubscribers = value)}
			>
				{value ? `≥ ${compact(value, locale)}` : m.nmFilterAny()}
			</button>
		{/each}
	</div>
</fieldset>
<fieldset>
	<legend>{m.nmFilterMore()}</legend>
	<div class="picks">
		<button
			type="button"
			class="pick"
			aria-pressed={net.filters.inFeeds}
			onclick={() => (net.filters.inFeeds = !net.filters.inFeeds)}>{m.nmFilterInFeeds()}</button
		>
		<button
			type="button"
			class="pick"
			aria-pressed={net.filters.official}
			onclick={() => (net.filters.official = !net.filters.official)}>{m.nmFilterOfficial()}</button
		>
	</div>
</fieldset>

{#if net.steps.length > 1}
	<div class="field">
		<label for="{uid}-least">
			{m.nmNetMinWeight()}
			<strong>≥ {n(net.least)}</strong>
		</label>
		<Slider
			id="{uid}-least"
			max={net.steps.length - 1}
			valuetext={m.nmNetMinWeightValue({ count: n(net.least) })}
			bind:value={() => step, (value) => (net.least = net.steps[value] ?? 1)}
		/>
	</div>
{/if}

<h3>{m.nmNetLook()}</h3>
<div class="field">
	<span>{m.nmNetSize()}</span>
	<FilterChips
		small
		label={m.nmNetSize()}
		options={sizes}
		bind:value={() => net.size, (value) => (net.sizeChoice = value)}
	/>
</div>
<div class="field">
	<span>{m.nmNetColor()}</span>
	<FilterChips small label={m.nmNetColor()} options={colors} bind:value={net.color} />
</div>

<style>
	fieldset,
	.field {
		padding: 0.6rem 0.5rem 0.2rem;
	}
	legend,
	.field > span,
	.field label {
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	.field label {
		display: flex;
		justify-content: space-between;
	}
	.field strong {
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.picks {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		padding-top: 0.4rem;
	}
	.pick {
		display: inline-flex;
		min-height: 2.25rem;
		align-items: center;
		gap: 0.4rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 0.75rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--ink);
		transition:
			border-color 150ms ease,
			background-color 150ms ease;
	}
	@media (pointer: coarse) {
		.pick {
			min-height: 2.75rem;
		}
	}
	.pick:hover {
		border-color: var(--accent);
	}
	.pick[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	.pick span {
		font-variant-numeric: tabular-nums;
		opacity: 0.7;
	}
	.pick i {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 999px;
		background: var(--c);
	}
	.rest {
		border-style: dashed;
		color: var(--accent);
	}
	button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	h3 {
		margin-top: 0.9rem;
		border-top: 1px solid var(--line);
		padding: 0.9rem 0.5rem 0;
		font-size: 0.95rem;
		font-weight: 750;
		color: var(--strong);
	}
</style>
