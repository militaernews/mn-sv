<script lang="ts">
	/** A group of channels at a glance: what they reach together, and which countries and kinds
	 *  they are made of. Both bars pick a part of the group. */
	import CountUp from '#lib/CountUp.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { categoryLabel, isCategory } from '#lib/newsmix/analysis.js';
	import { compact, full } from '#lib/newsmix/format.js';
	import { groupFigures, tally } from '#lib/newsmix/groups.js';
	import { KIND_ICONS } from '#lib/newsmix/kinds.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import type { ChannelSummary } from '#lib/newsmix/types.js';
	import ShareBar from './ShareBar.svelte';

	interface Props {
		channels: readonly ChannelSummary[];
		/** The picked country and kind, empty for all. */
		region?: string;
		kind?: string;
	}
	let { channels, region = $bindable(''), kind = $bindable('') }: Props = $props();

	const locale = $derived(localeState.value);
	const figures = $derived(groupFigures(channels));

	const regions = $derived(
		tally(channels.flatMap((channel) => channel.regions)).map(({ value, count }) => ({
			id: value,
			label: regionName(value, locale),
			count,
			sign: regionFlag(value)
		}))
	);
	const kinds = $derived(
		tally(channels.map((channel) => channel.category)).flatMap(({ value, count }) =>
			isCategory(value)
				? [{ id: value, label: categoryLabel(value), count, icon: KIND_ICONS[value] }]
				: []
		)
	);
</script>

<div class="overview">
	<dl>
		{#if figures.subscriptions}
			<div>
				<dd title={full(figures.subscriptions, locale)}>
					<CountUp
						value={figures.subscriptions}
						format={(value) => compact(Math.max(0, value), locale)}
					/>
				</dd>
				<dt>{m.nmGroupReach()}</dt>
			</div>
		{/if}
		{#if figures.perDay}
			<div>
				<dd>
					<CountUp
						value={figures.perDay}
						format={(value) => full(Math.max(0, Math.round(value)), locale)}
					/>
				</dd>
				<dt>{m.nmGroupPosts()}</dt>
			</div>
		{/if}
		{#if figures.quiet}
			<div>
				<dd>{full(figures.quiet, locale)}</dd>
				<dt>{m.nmGroupQuiet()}</dt>
			</div>
		{/if}
	</dl>
	{#if regions.length > 1}
		<ShareBar title={m.nmCountries()} parts={regions} bind:value={region} />
	{/if}
	{#if kinds.length > 1}
		<ShareBar title={m.nmKinds()} parts={kinds} bind:value={kind} />
	{/if}
</div>

<style>
	.overview {
		display: grid;
		gap: 1.1rem 2rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1rem;
	}
	dl {
		display: flex;
		flex-wrap: wrap;
		align-items: start;
		gap: 0.9rem 2rem;
	}
	dl div {
		display: grid;
	}
	dl:empty {
		display: none;
	}
	dd {
		font-size: 1.6rem;
		font-weight: 800;
		line-height: 1.2;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	dt {
		font-size: 0.8rem;
		color: var(--muted);
	}
	@media (width >= 48rem) {
		.overview {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			padding: 1.25rem;
		}
		dl {
			grid-column: 1 / -1;
		}
	}
</style>
