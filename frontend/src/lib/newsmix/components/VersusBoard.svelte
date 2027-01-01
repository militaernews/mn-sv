<script lang="ts">
	/** Two channels face to face: who is ahead in how many figures, and every figure with bars
	 *  that grow from the middle. The names stay in sight while scrolling. */
	import type { Snippet } from 'svelte';
	import IconInfo from '~icons/lucide/info';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { categoryLabel, isCategory } from '#lib/newsmix/analysis.js';
	import {
		duel,
		factorOf,
		NEUTRAL,
		verdict,
		versusBars,
		type VersusKey,
		type VersusRow
	} from '#lib/newsmix/compare.js';
	import { full } from '#lib/newsmix/format.js';
	import { languageLabel } from '#lib/newsmix/languages.js';
	import { channelPath } from '#lib/newsmix/links.js';
	import { displayName } from '#lib/newsmix/names.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import type { ChannelSummary } from '#lib/newsmix/types.js';
	import {
		scoreWord,
		timesOf,
		VERSUS_GROUPS,
		versusHint,
		versusLabel,
		versusValue
	} from '#lib/newsmix/versusFigures.js';
	import ChannelAvatar from './ChannelAvatar.svelte';
	import FavoriteButton from './FavoriteButton.svelte';

	type Side = ChannelSummary & { description: string | null };
	interface Props {
		a: Side;
		b: Side;
		rows: readonly VersusRow[];
		/** Buttons under the result. */
		children?: Snippet;
	}
	let { a, b, rows, children }: Props = $props();

	const locale = $derived(localeState.value);
	const nameOf = (channel: Side) => displayName(channel.name, channel.username, channel.language);
	const names = $derived({ a: nameOf(a), b: nameOf(b) });
	const result = $derived(verdict(rows));
	const counted = $derived(rows.filter((row) => !NEUTRAL.has(row.key) && duel(row.a, row.b)));
	const groups = $derived(
		VERSUS_GROUPS.map((group) => ({
			...group,
			rows: group.keys.flatMap((key) => rows.find((row) => row.key === key) ?? [])
		})).filter((group) => group.rows.length)
	);

	/** Who is ahead overall, in one sentence. */
	const lead = $derived.by(() => {
		if (!result.total) return '';
		if (result.a === result.b) return m.nmVersusEven({ won: result.a, total: result.total });
		const side = result.a > result.b ? 'a' : 'b';
		return m.nmVersusLead({ name: names[side], won: result[side], total: result.total });
	});
	const gap = $derived(
		result.widest
			? m.nmVersusGap({
					figure: versusLabel(result.widest.key),
					name: names[result.widest.side],
					factor: timesOf(result.widest.factor, locale)
				})
			: ''
	);

	const facts = (channel: Side) =>
		[
			channel.region
				? [regionFlag(channel.region), regionName(channel.region, locale)].filter(Boolean).join(' ')
				: null,
			isCategory(channel.category) ? categoryLabel(channel.category) : null,
			channel.language ? languageLabel(channel.language, locale) : null
		]
			.filter(Boolean)
			.join(' · ');

	/** A bar stands back when its side is behind, or when there is nothing to compare with. */
	const ahead = (side: 'a' | 'b', winner: string | null) =>
		winner !== side && winner !== 'tie' && 'behind';

	/** The figure whose explanation is open. */
	let asked = $state<VersusKey | ''>('');
</script>

{#snippet face(side: 'a' | 'b', channel: Side)}
	<div
		class={[
			'grid justify-items-center gap-[0.2rem] text-center',
			side === 'a'
				? 'col-start-1 row-start-1 md:[grid-row:1/span_2]'
				: 'col-start-3 row-start-1 md:[grid-row:1/span_2]'
		]}
	>
		<a
			class="group grid max-w-full justify-items-center gap-2 text-strong"
			href={channelPath(channel.channelId, channel.username)}
		>
			<span
				class={[
					'block rounded-full border-[3px] p-[3px] transition-transform duration-200 ease-[ease] group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100',
					side === 'a' ? 'border-[var(--nm-c1)]' : 'border-[var(--nm-c2)]'
				]}
			>
				<ChannelAvatar
					name={names[side]}
					username={channel.username}
					avatarUrl={channel.avatar}
					size="lg"
				/>
			</span>
			<strong
				class="text-[1.05rem] font-extrabold leading-[1.25] [overflow-wrap:anywhere] group-hover:underline md:text-[1.3rem]"
				>{names[side]}</strong
			>
		</a>
		<p class="text-[0.8rem] text-muted">{facts(channel)}</p>
		{#if channel.description}<p
				class="hidden max-w-[34ch] overflow-hidden text-[0.85rem] leading-[1.45] text-ink md:mt-[0.3rem] md:line-clamp-2"
			>
				{channel.description}
			</p>{/if}
		<FavoriteButton channelId={channel.channelId} name={names[side]} />
	</div>
{/snippet}

{#snippet value(side: 'a' | 'b', row: VersusRow, winner: 'a' | 'b' | 'tie' | null)}
	{const own = $derived(row[side])}
	{const place = $derived(side === 'a' ? row.placeA : row.placeB)}
	{const factor = $derived(row.key === 'score' ? null : factorOf(row.a, row.b))}
	<div class={['grid min-w-0 leading-[1.25]', side === 'b' && 'justify-items-end text-right']}>
		<span class="sr-only">{names[side]}: </span>
		{#if own == null}
			<b
				class={[
					'text-[1.15rem] tabular-nums md:text-[1.3rem]',
					winner === side
						? 'font-extrabold text-strong'
						: winner
							? 'font-semibold text-muted'
							: 'font-semibold text-ink'
				]}
				aria-hidden="true">–</b
			><small
				class={[
					'flex flex-wrap items-center gap-x-[0.4rem] gap-y-[0.1rem] text-[0.75rem] text-muted',
					side === 'b' && 'justify-end'
				]}>{m.nmVersusNone()}</small
			>
		{:else}
			<b
				class={[
					'text-[1.15rem] tabular-nums md:text-[1.3rem]',
					winner === side
						? 'font-extrabold text-strong'
						: winner
							? 'font-semibold text-muted'
							: 'font-semibold text-ink'
				]}
				title={full(own, locale)}>{versusValue(row.key, own, locale)}</b
			>
			<small
				class={[
					'flex flex-wrap items-center gap-x-[0.4rem] gap-y-[0.1rem] text-[0.75rem] text-muted',
					side === 'b' && 'justify-end'
				]}
			>
				{#if row.key === 'score'}
					{scoreWord(own)}
				{:else if place}
					<abbr class="no-underline" title={m.nmVersusPlace({ place, total: row.of })}
						>#{full(place, locale)}</abbr
					>
				{/if}
				{#if winner === side && factor && factor >= 1.1}
					<span
						class={[
							'rounded-full px-[0.4rem] font-bold text-strong',
							side === 'b'
								? 'bg-[color-mix(in_srgb,var(--nm-c2)_18%,transparent)]'
								: 'bg-[color-mix(in_srgb,var(--nm-c1)_16%,transparent)]'
						]}>{timesOf(factor, locale)}×</span
					>
				{/if}
			</small>
		{/if}
	</div>
{/snippet}

<section
	class="rounded-[1.1rem] border border-line bg-card px-4 pt-5 pb-3 md:px-7 md:pt-7 md:pb-4"
	aria-label={m.nmCompareTitle()}
>
	<div
		class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] grid-rows-[auto_auto] items-start gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-6"
	>
		{@render face('a', a)}
		<p
			class="col-start-2 row-start-1 mt-[1.1rem] flex items-baseline justify-center gap-[0.35rem] text-[1.9rem] font-extrabold leading-none tabular-nums text-strong md:mt-[0.9rem] md:text-[2.8rem]"
			aria-hidden="true"
		>
			<span>{full(result.a, locale)}</span><i class="not-italic text-muted">:</i><span
				>{full(result.b, locale)}</span
			>
		</p>
		{@render face('b', b)}
		{#if lead}
			<div
				class="row-start-2 [grid-column:1/-1] mt-[0.6rem] grid justify-items-center gap-[0.3rem] text-center md:[grid-column:2] md:row-start-2"
			>
				<ol class="mb-[0.35rem] flex w-[min(100%,26rem)] gap-[3px]">
					{#each counted as row (row.key)}
						{const winner = $derived(duel(row.a, row.b))}
						{const who = $derived(
							winner === 'a' || winner === 'b' ? names[winner] : m.nmVersusDraw()
						)}
						<li class="flex-1">
							<a
								href="#nm-fig-{row.key}"
								class={[
									"relative block h-[0.7rem] rounded-[0.2rem] transition-transform duration-150 ease-[ease] hover:scale-y-150 motion-reduce:transition-none motion-reduce:hover:scale-y-100 after:absolute after:inset-x-[-1px] after:inset-y-[-0.9rem] after:content-['']",
									winner === 'a'
										? 'bg-[var(--nm-c1)]'
										: winner === 'b'
											? 'bg-[var(--nm-c2)]'
											: 'bg-[var(--nm-other)]'
								]}
								title="{versusLabel(row.key)}: {who}"
								aria-label="{versusLabel(row.key)}: {who}"
							></a>
						</li>
					{/each}
				</ol>
				<p class="text-[1.05rem] font-bold text-balance text-strong">{lead}</p>
				{#if gap}<p class="max-w-[52ch] text-[0.9rem] text-balance text-muted">{gap}</p>{/if}
				{@render children?.()}
			</div>
		{/if}
	</div>

	<div
		class="sticky top-[var(--site-header)] z-[5] mt-[1.1rem] -mx-4 grid grid-cols-2 gap-3 border-y border-line bg-card px-4 py-[0.45rem] md:-mx-7 md:px-7"
		aria-hidden="true"
	>
		{#each ['a', 'b'] as const as side (side)}
			{const channel = $derived(side === 'a' ? a : b)}
			<span
				class={[
					'flex min-w-0 items-center gap-2 text-[0.875rem] font-bold text-strong',
					side === 'b' && 'flex-row-reverse text-right'
				]}
			>
				<ChannelAvatar
					name={names[side]}
					username={channel.username}
					avatarUrl={channel.avatar}
					size="xs"
				/>
				<span class="overflow-hidden text-ellipsis whitespace-nowrap">{names[side]}</span>
			</span>
		{/each}
	</div>

	{#each groups as group (group.id)}
		<h2 class="mt-[1.1rem] text-center text-[0.8rem] font-bold text-muted">{group.title()}</h2>
		<ul>
			{#each group.rows as row (row.key)}
				{const winner = $derived(duel(row.a, row.b))}
				{const bars = $derived(versusBars(row.a, row.b))}
				<li
					class="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)_minmax(0,1fr)] scroll-mt-[calc(var(--site-header)_+_4rem)] items-center gap-x-2 gap-y-[0.15rem] rounded-[0.7rem] border-t border-line py-[0.6rem] first:border-t-0 motion-safe:[&:target]:animate-[nm-versus-found_1.4s_ease-out]"
					id="nm-fig-{row.key}"
				>
					{@render value('a', row, winner)}
					<button
						type="button"
						class="group relative inline-flex max-w-[9.5rem] items-center gap-[0.3rem] rounded-[0.5rem] text-center text-[0.875rem] font-semibold leading-[1.25] text-ink after:absolute after:inset-x-[-0.4rem] after:inset-y-[-0.8rem] after:content-[''] md:max-w-none"
						aria-expanded={asked === row.key}
						aria-controls="nm-what-{row.key}"
						onclick={() => (asked = asked === row.key ? '' : row.key)}
					>
						{versusLabel(row.key)}
						<IconInfo
							class={[
								'size-3.5 shrink-0 transition-colors duration-150 ease-[ease] group-hover:text-accent motion-reduce:transition-none',
								asked === row.key ? 'text-accent' : 'text-muted'
							]}
							aria-hidden="true"
						/>
					</button>
					{@render value('b', row, winner)}
					<div class="col-span-full mt-[0.35rem] grid grid-cols-2 gap-[3px]" aria-hidden="true">
						<span
							class="flex h-[0.55rem] justify-end rounded-l-[0.3rem] bg-[color-mix(in_srgb,var(--muted)_14%,transparent)]"
							><i
								class={[
									'w-[calc(var(--part)*100%)] origin-right rounded-l-[0.3rem] bg-[var(--nm-c1)] transition-[width] duration-[350ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-safe:animate-[nm-versus-grow_600ms_cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none',
									ahead('a', winner) && 'opacity-50'
								]}
								style:--part={bars.a}
							></i></span
						>
						<span
							class="flex h-[0.55rem] rounded-r-[0.3rem] bg-[color-mix(in_srgb,var(--muted)_14%,transparent)]"
							><i
								class={[
									'w-[calc(var(--part)*100%)] origin-left rounded-r-[0.3rem] bg-[var(--nm-c2)] transition-[width] duration-[350ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-safe:animate-[nm-versus-grow_600ms_cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none',
									ahead('b', winner) && 'opacity-50'
								]}
								style:--part={bars.b}
							></i></span
						>
					</div>
					<p
						class="col-span-full mx-auto mt-[0.4rem] max-w-[60ch] text-center text-[0.85rem] text-balance text-muted"
						id="nm-what-{row.key}"
						hidden={asked !== row.key}
					>
						{versusHint(row.key)}
						{#if NEUTRAL.has(row.key)}{m.nmVersusNotCounted()}{/if}
					</p>
				</li>
			{/each}
		</ul>
	{/each}
</section>

<style>
	@keyframes -global-nm-versus-grow {
		from {
			transform: scaleX(0);
		}
	}
	@keyframes -global-nm-versus-found {
		from {
			background: var(--accent-soft);
		}
	}
</style>
