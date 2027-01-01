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

<div
	class="grid gap-x-8 gap-y-[1.1rem] rounded-2xl border border-line bg-card p-4 md:grid-cols-2 md:p-5"
>
	<dl class="flex flex-wrap items-start gap-x-8 gap-y-[0.9rem] empty:hidden md:col-span-full">
		{#if figures.subscriptions}
			<div class="grid">
				<dd
					class="text-[1.6rem] font-extrabold leading-[1.2] tabular-nums text-strong"
					title={full(figures.subscriptions, locale)}
				>
					<CountUp
						value={figures.subscriptions}
						format={(value) => compact(Math.max(0, value), locale)}
					/>
				</dd>
				<dt class="text-[0.8rem] text-muted">{m.nmGroupReach()}</dt>
			</div>
		{/if}
		{#if figures.perDay}
			<div class="grid">
				<dd class="text-[1.6rem] font-extrabold leading-[1.2] tabular-nums text-strong">
					<CountUp
						value={figures.perDay}
						format={(value) => full(Math.max(0, Math.round(value)), locale)}
					/>
				</dd>
				<dt class="text-[0.8rem] text-muted">{m.nmGroupPosts()}</dt>
			</div>
		{/if}
		{#if figures.quiet}
			<div class="grid">
				<dd class="text-[1.6rem] font-extrabold leading-[1.2] tabular-nums text-strong">
					{full(figures.quiet, locale)}
				</dd>
				<dt class="text-[0.8rem] text-muted">{m.nmGroupQuiet()}</dt>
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
