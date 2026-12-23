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
	<div class={['face', side]}>
		<a href={channelPath(channel.channelId, channel.username)}>
			<span class="ringed">
				<ChannelAvatar
					name={names[side]}
					username={channel.username}
					avatarUrl={channel.avatar}
					size="lg"
				/>
			</span>
			<strong>{names[side]}</strong>
		</a>
		<p class="facts">{facts(channel)}</p>
		{#if channel.description}<p class="about">{channel.description}</p>{/if}
		<FavoriteButton channelId={channel.channelId} name={names[side]} />
	</div>
{/snippet}

{#snippet value(side: 'a' | 'b', row: VersusRow, winner: 'a' | 'b' | 'tie' | null)}
	{const own = $derived(row[side])}
	{const place = $derived(side === 'a' ? row.placeA : row.placeB)}
	{const factor = $derived(row.key === 'score' ? null : factorOf(row.a, row.b))}
	<div class={['value', side, winner === side && 'won', winner && winner !== side && 'behind']}>
		<span class="sr-only">{names[side]}: </span>
		{#if own == null}
			<b aria-hidden="true">–</b><small>{m.nmVersusNone()}</small>
		{:else}
			<b title={full(own, locale)}>{versusValue(row.key, own, locale)}</b>
			<small>
				{#if row.key === 'score'}
					{scoreWord(own)}
				{:else if place}
					<abbr title={m.nmVersusPlace({ place, total: row.of })}>#{full(place, locale)}</abbr>
				{/if}
				{#if winner === side && factor && factor >= 1.1}
					<span class="times">{timesOf(factor, locale)}×</span>
				{/if}
			</small>
		{/if}
	</div>
{/snippet}

<section class="board" aria-label={m.nmCompareTitle()}>
	<div class="faces">
		{@render face('a', a)}
		<p class="points" aria-hidden="true">
			<span>{full(result.a, locale)}</span><i>:</i><span>{full(result.b, locale)}</span>
		</p>
		{@render face('b', b)}
		{#if lead}
			<div class="result">
				<ol class="pips">
					{#each counted as row (row.key)}
						{const winner = $derived(duel(row.a, row.b))}
						{const who = $derived(
							winner === 'a' || winner === 'b' ? names[winner] : m.nmVersusDraw()
						)}
						<li>
							<a
								href="#nm-fig-{row.key}"
								class={[winner]}
								title="{versusLabel(row.key)}: {who}"
								aria-label="{versusLabel(row.key)}: {who}"
							></a>
						</li>
					{/each}
				</ol>
				<p class="lead">{lead}</p>
				{#if gap}<p class="gap">{gap}</p>{/if}
				{@render children?.()}
			</div>
		{/if}
	</div>

	<div class="head" aria-hidden="true">
		{#each ['a', 'b'] as const as side (side)}
			{const channel = $derived(side === 'a' ? a : b)}
			<span class={['who', side]}>
				<ChannelAvatar
					name={names[side]}
					username={channel.username}
					avatarUrl={channel.avatar}
					size="xs"
				/>
				<span>{names[side]}</span>
			</span>
		{/each}
	</div>

	{#each groups as group (group.id)}
		<h2>{group.title()}</h2>
		<ul>
			{#each group.rows as row (row.key)}
				{const winner = $derived(duel(row.a, row.b))}
				{const bars = $derived(versusBars(row.a, row.b))}
				<li class="row" id="nm-fig-{row.key}">
					{@render value('a', row, winner)}
					<button
						type="button"
						class="what"
						aria-expanded={asked === row.key}
						aria-controls="nm-what-{row.key}"
						onclick={() => (asked = asked === row.key ? '' : row.key)}
					>
						{versusLabel(row.key)}
						<IconInfo class="size-3.5 shrink-0" aria-hidden="true" />
					</button>
					{@render value('b', row, winner)}
					<div class="bars" aria-hidden="true">
						<span><i class={['a', ahead('a', winner)]} style:--part={bars.a}></i></span>
						<span><i class={['b', ahead('b', winner)]} style:--part={bars.b}></i></span>
					</div>
					<p class="hint" id="nm-what-{row.key}" hidden={asked !== row.key}>
						{versusHint(row.key)}
						{#if NEUTRAL.has(row.key)}{m.nmVersusNotCounted()}{/if}
					</p>
				</li>
			{/each}
		</ul>
	{/each}
</section>

<style>
	.board {
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 1.25rem 1rem 0.75rem;
	}
	.faces {
		display: grid;
		grid-template:
			'a points b' auto
			'result result result' auto / minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: start;
		gap: 0.5rem;
	}
	.face {
		display: grid;
		grid-area: a;
		justify-items: center;
		gap: 0.2rem;
		text-align: center;
	}
	.face.b {
		grid-area: b;
	}
	.face a {
		display: grid;
		max-width: 100%;
		justify-items: center;
		gap: 0.5rem;
		color: var(--strong);
	}
	.face strong {
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1.25;
		overflow-wrap: anywhere;
	}
	.face a:hover strong {
		text-decoration: underline;
	}
	.ringed {
		display: block;
		border: 3px solid var(--nm-c1);
		border-radius: 999px;
		padding: 3px;
		transition: transform 200ms ease;
	}
	.b .ringed {
		border-color: var(--nm-c2);
	}
	.face a:hover .ringed {
		transform: scale(1.05);
	}
	.facts {
		font-size: 0.8rem;
		color: var(--muted);
	}
	.about {
		display: none;
		max-width: 34ch;
		overflow: hidden;
		font-size: 0.85rem;
		line-height: 1.45;
		color: var(--ink);
	}
	.points {
		display: flex;
		grid-area: points;
		align-items: baseline;
		justify-content: center;
		gap: 0.35rem;
		margin-top: 1.1rem;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.points i {
		font-style: normal;
		color: var(--muted);
	}

	.result {
		display: grid;
		grid-area: result;
		justify-items: center;
		gap: 0.3rem;
		margin-top: 0.6rem;
		text-align: center;
	}
	.pips {
		display: flex;
		width: min(100%, 26rem);
		gap: 3px;
		margin-bottom: 0.35rem;
	}
	.pips li {
		flex: 1;
	}
	.pips a {
		position: relative;
		display: block;
		height: 0.7rem;
		border-radius: 0.2rem;
		background: var(--nm-other);
		transition: transform 150ms ease;
	}
	/* A thumb needs more room than the coloured part. */
	.pips a::after {
		content: '';
		position: absolute;
		inset: -0.9rem -1px;
	}
	.pips .a {
		background: var(--nm-c1);
	}
	.pips .b {
		background: var(--nm-c2);
	}
	.pips a:hover {
		transform: scaleY(1.5);
	}
	.lead {
		font-size: 1.05rem;
		font-weight: 700;
		text-wrap: balance;
		color: var(--strong);
	}
	.gap {
		max-width: 52ch;
		font-size: 0.9rem;
		text-wrap: balance;
		color: var(--muted);
	}

	.head {
		position: sticky;
		top: var(--site-header, 0px);
		z-index: 5;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
		margin: 1.1rem -1rem 0;
		border-block: 1px solid var(--line);
		background: var(--card);
		padding: 0.45rem 1rem;
	}
	.who {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
	}
	.who.b {
		flex-direction: row-reverse;
		text-align: right;
	}
	.who > span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	h2 {
		margin-top: 1.1rem;
		font-size: 0.8rem;
		font-weight: 700;
		text-align: center;
		color: var(--muted);
	}
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, auto) minmax(0, 1fr);
		align-items: center;
		gap: 0.15rem 0.5rem;
		scroll-margin-top: calc(var(--site-header, 0px) + 4rem);
		border-radius: 0.7rem;
		padding-block: 0.6rem;
	}
	.row + .row {
		border-top: 1px solid var(--line);
	}
	.row:target {
		animation: found 1.4s ease-out;
	}
	.value {
		display: grid;
		min-width: 0;
		line-height: 1.25;
	}
	.value.b {
		justify-items: end;
		text-align: right;
	}
	.value b {
		font-size: 1.15rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
	}
	.value.won b {
		font-weight: 800;
		color: var(--strong);
	}
	.value.behind b {
		color: var(--muted);
	}
	.value small {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.1rem 0.4rem;
		font-size: 0.75rem;
		color: var(--muted);
	}
	.value.b small {
		justify-content: end;
	}
	.value abbr {
		text-decoration: none;
	}
	.times {
		border-radius: 999px;
		background: color-mix(in srgb, var(--nm-c1) 16%, transparent);
		padding-inline: 0.4rem;
		font-weight: 700;
		color: var(--strong);
	}
	.b .times {
		background: color-mix(in srgb, var(--nm-c2) 18%, transparent);
	}
	.what {
		position: relative;
		display: inline-flex;
		max-width: 9.5rem;
		align-items: center;
		gap: 0.3rem;
		border-radius: 0.5rem;
		font-size: 0.875rem;
		font-weight: 600;
		line-height: 1.25;
		text-align: center;
		color: var(--ink);
	}
	.what::after {
		content: '';
		position: absolute;
		inset: -0.8rem -0.4rem;
	}
	.what :global(svg) {
		color: var(--muted);
		transition: color 150ms ease;
	}
	.what:hover :global(svg),
	.what[aria-expanded='true'] :global(svg) {
		color: var(--accent);
	}
	.bars {
		display: grid;
		grid-column: 1 / -1;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 3px;
		margin-top: 0.35rem;
	}
	.bars span {
		display: flex;
		height: 0.55rem;
		background: color-mix(in srgb, var(--muted) 14%, transparent);
	}
	.bars span:first-child {
		justify-content: end;
		border-radius: 0.3rem 0 0 0.3rem;
	}
	.bars span:last-child {
		border-radius: 0 0.3rem 0.3rem 0;
	}
	.bars i {
		width: calc(var(--part) * 100%);
		transition: width 350ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.bars .a {
		border-radius: 0.3rem 0 0 0.3rem;
		background: var(--nm-c1);
		transform-origin: right;
	}
	.bars .b {
		border-radius: 0 0.3rem 0.3rem 0;
		background: var(--nm-c2);
		transform-origin: left;
	}
	.bars .behind {
		opacity: 0.5;
	}
	.hint {
		grid-column: 1 / -1;
		max-width: 60ch;
		margin: 0.4rem auto 0;
		font-size: 0.85rem;
		text-align: center;
		text-wrap: balance;
		color: var(--muted);
	}

	@media (width >= 48rem) {
		.board {
			padding: 1.75rem 1.75rem 1rem;
		}
		/* The result stands between the two. */
		.faces {
			grid-template:
				'a points b' auto
				'a result b' 1fr / minmax(0, 1fr) minmax(0, 24rem) minmax(0, 1fr);
			column-gap: 1.5rem;
		}
		.about {
			display: -webkit-box;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 2;
			line-clamp: 2;
			margin-top: 0.3rem;
		}
		.face strong {
			font-size: 1.3rem;
		}
		.points {
			margin-top: 0.9rem;
			font-size: 2.8rem;
		}
		.head {
			margin-inline: -1.75rem;
			padding-inline: 1.75rem;
		}
		.value b {
			font-size: 1.3rem;
		}
		.what {
			max-width: none;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.bars i {
			animation: grow 600ms cubic-bezier(0.2, 0.8, 0.2, 1);
		}
	}
	@keyframes grow {
		from {
			transform: scaleX(0);
		}
	}
	@keyframes found {
		from {
			background: var(--accent-soft);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bars i,
		.pips a,
		.ringed {
			transition: none;
		}
		.pips a:hover,
		.face a:hover .ringed {
			transform: none;
		}
	}
</style>
