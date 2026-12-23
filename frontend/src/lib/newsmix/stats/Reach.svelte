<script lang="ts">
	/** Size against reach: every channel is a dot, so a small channel that nearly everybody reads
	 *  can be told from a large one that few look at. The table has the same figures. */
	import { flip } from 'svelte/animate';
	import { prefersReducedMotion } from 'svelte/motion';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import FilterChips from '#lib/FilterChips.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { compact, full } from '../format.js';
	import { channelPath } from '../links.js';
	import { regionFlag } from '../regions.js';
	import {
		ceilingOf,
		decades,
		dotsOf,
		quartersOf,
		sizeMatters,
		type Dot,
		type Rate
	} from './figures.js';
	import Panel from './Panel.svelte';

	interface Row {
		channelId: number;
		name: string;
		username: string | null;
		bias: string | null;
		subscribers: number | null;
		err: number | null;
		err24: number | null;
		er: number | null;
	}
	interface Props {
		id: string;
		/** Null while it is on its way. */
		ranking: { days: number; channels: Row[] } | null;
	}
	let { id, ranking }: Props = $props();

	const locale = $derived(localeState.value);
	const RATES: Record<Rate, { short: () => string; name: () => string; hint: () => string }> = {
		err: { short: m.nmEngErr, name: m.nmEngErrName, hint: m.nmEngErrHint },
		err24: { short: m.nmEngErr24, name: m.nmEngErr24Name, hint: m.nmEngErr24Hint },
		er: { short: m.nmEngEr, name: m.nmEngErName, hint: m.nmEngErHint }
	};
	let rate = $state<Rate>('err');
	let view = $state<'chart' | 'table'>('chart');

	const percent = (value: number | null) =>
		value === null
			? '–'
			: new Intl.NumberFormat(locale, {
					style: 'percent',
					maximumFractionDigits: value < 10 ? 1 : 0
				}).format(value / 100);

	const rows = $derived(ranking?.channels ?? []);
	const dots = $derived(dotsOf(rows, rate));
	const byRate = $derived(dots.toSorted((a, b) => b.value - a.value));
	const quarters = $derived(quartersOf(dots));
	const says = $derived.by(() => {
		const matters = sizeMatters(quarters);
		if (!matters) return ranking ? m.statsEngagementText({ days: ranking.days }) : null;
		const values = {
			small: percent(quarters[0].median),
			large: percent(quarters[quarters.length - 1].median)
		};
		return matters === 'small'
			? m.statsReachSmall(values)
			: matters === 'large'
				? m.statsReachLarge(values)
				: m.statsReachEven(values);
	});

	/* The plot: sizes run from hundreds to millions, so every step to the right is ten times more. */
	const top = $derived(ceilingOf(dots.map((dot) => dot.value)));
	const least = $derived(Math.log10(Math.max(1, dots[0]?.subscribers ?? 1)) - 0.06);
	const most = $derived(Math.log10(Math.max(10, dots.at(-1)?.subscribers ?? 10)) + 0.06);
	const x = (subscribers: number) =>
		((Math.log10(Math.max(1, subscribers)) - least) / (most - least)) * 100;
	const y = (value: number) => 100 - (Math.min(value, top) / top) * 100;

	let pointed = $state<number | null>(null);
	/** Without a pointer the plot introduces the channel with the highest rate. */
	const shown = $derived(dots.find((dot) => dot.channelId === pointed) ?? byRate[0]);
	const place = $derived(shown ? byRate.indexOf(shown) + 1 : 0);

	function point(event: PointerEvent & { currentTarget: HTMLElement }) {
		const { left, top: edge, width, height } = event.currentTarget.getBoundingClientRect();
		const px = event.clientX - left;
		const py = event.clientY - edge;
		let nearest: Dot | undefined;
		let gap = Infinity;
		for (const dot of dots) {
			const away = Math.hypot(
				(x(dot.subscribers) / 100) * width - px,
				(y(dot.value) / 100) * height - py
			);
			if (away < gap) [nearest, gap] = [dot, away];
		}
		if (nearest) pointed = nearest.channelId;
	}
	function onkeydown(event: KeyboardEvent) {
		const list = event.key === 'ArrowUp' || event.key === 'ArrowDown' ? byRate : dots;
		const at = list.indexOf(shown);
		const goal: Record<string, number> = {
			ArrowLeft: at - 1,
			ArrowRight: at + 1,
			ArrowUp: at - 1,
			ArrowDown: at + 1,
			Home: 0,
			End: list.length - 1
		};
		if (!(event.key in goal)) return;
		event.preventDefault();
		pointed = list[Math.min(list.length - 1, Math.max(0, goal[event.key]))].channelId;
	}

	/* The table. */
	type Column = Rate | 'subscribers';
	const FIRST = 12;
	let sorted = $state<{ by: Column; down: boolean }>({ by: 'err', down: true });
	let all = $state(false);
	const lines = $derived(
		rows.toSorted((a, b) => {
			const [p, q] = [a[sorted.by], b[sorted.by]];
			// Missing figures always come last.
			if (p === null || q === null) return Number(p === null) - Number(q === null);
			return sorted.down ? q - p : p - q;
		})
	);
	const sort = (by: Column) => (sorted = { by, down: sorted.by === by ? !sorted.down : true });
</script>

{#snippet choices()}
	<FilterChips
		label={m.nmEngMetric()}
		options={(['err', 'err24', 'er'] as const).map((key) => ({
			id: key,
			label: RATES[key].name()
		}))}
		small
		bind:value={() => rate, (next) => ((rate = next), (sorted = { by: next, down: true }))}
	/>
	<FilterChips
		label={m.statsReach()}
		options={[
			{ id: 'chart', label: m.statsReachChart() },
			{ id: 'table', label: m.statsReachTable() }
		]}
		small
		bind:value={view}
	/>
{/snippet}

<Panel {id} title={m.statsReach()} {says} choices={rows.length ? choices : undefined}>
	{#if !ranking}
		<div class="wait" aria-hidden="true"></div>
	{:else if !rows.length}
		<p class="note">{m.statsEngagementEmpty()}</p>
	{:else if view === 'chart' && shown}
		<div class="readout">
			<a href={channelPath(shown.channelId, shown.username)}>
				{#if shown.bias}<span aria-hidden="true">{regionFlag(shown.bias)}</span>{/if}
				<span class="truncate">{shown.name}</span>
				<IconArrowRight class="size-4 shrink-0" aria-hidden="true" />
			</a>
			<span><strong>{percent(shown.value)}</strong> {RATES[rate].short()}</span>
			<span><b>{full(shown.subscribers, locale)}</b> {m.nmFigureSubscribers()}</span>
			<span>{m.statsReachPlace({ place, total: full(dots.length, locale) })}</span>
		</div>
		<div class="frame">
			<div class="scale" aria-hidden="true">
				{#each [1, 0.5, 0] as share (share)}
					<span style:top="{(1 - share) * 100}%">{percent(top * share)}</span>
				{/each}
			</div>
			<div
				class="plot"
				role="slider"
				tabindex="0"
				aria-label="{m.statsReach()}, {RATES[rate].name()}. {m.statsReachHint()}"
				aria-valuemin={1}
				aria-valuemax={dots.length}
				aria-valuenow={place}
				aria-valuetext="{shown.name}: {percent(shown.value)}, {full(
					shown.subscribers,
					locale
				)} {m.nmFigureSubscribers()}. {m.statsReachPlace({ place, total: dots.length })}"
				onpointermove={point}
				onpointerdown={point}
				{onkeydown}
			>
				{#each [0, 50] as line (line)}<span class="across" style:top="{line}%"></span>{/each}
				{#each decades(10 ** least, 10 ** most) as tick (tick)}
					<span class="down" style:left="{x(tick)}%"></span>
				{/each}
				{#each quarters as quarter (quarter.from)}
					<span
						class="middle"
						style:left="{x(quarter.from)}%"
						style:width="{x(quarter.to) - x(quarter.from)}%"
						style:top="{y(quarter.median)}%"
					></span>
				{/each}
				{#each dots as dot, i (dot.channelId)}
					<span
						class={['dot', dot.value > top && 'over', dot === shown && 'on']}
						style:left="{x(dot.subscribers)}%"
						style:top="{y(dot.value)}%"
						style:--turn="{(i / dots.length) * 420}ms"
						title={dot.value > top ? m.statsReachAbove() : undefined}
					></span>
				{/each}
			</div>
			<div class="ticks" aria-hidden="true">
				{#each decades(10 ** least, 10 ** most) as tick (tick)}
					<span style:left="{x(tick)}%">{compact(tick, locale)}</span>
				{/each}
			</div>
		</div>
		<p class="key">
			{#if quarters.length}<span><i class="middle-key"></i>{m.statsReachMedian()}</span>{/if}
			<span class="axis"
				>{m.statsReachAxis()} <IconArrowRight class="size-3.5" aria-hidden="true" /></span
			>
		</p>
		<p class="note">{RATES[rate].hint()} {m.statsReachHint()}</p>
	{:else}
		<!-- A region that scrolls has to be reachable by keyboard. -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="sheet" role="region" tabindex="0" aria-labelledby="{id}-caption">
			<table>
				<caption id="{id}-caption" class="sr-only"
					>{m.statsEngagementCaption({ days: ranking.days })}</caption
				>
				<thead>
					<tr>
						<th scope="col">{m.statsChannel()}</th>
						{#each ['subscribers', 'err', 'err24', 'er'] as const as column (column)}
							{const on = $derived(sorted.by === column)}
							<th
								scope="col"
								aria-sort={on ? (sorted.down ? 'descending' : 'ascending') : undefined}
							>
								<button
									type="button"
									title={column === 'subscribers' ? undefined : RATES[column].name()}
									onclick={() => sort(column)}
								>
									{column === 'subscribers' ? m.nmSubscribers() : RATES[column].short()}
									<span aria-hidden="true">{on ? (sorted.down ? '↓' : '↑') : ''}</span>
								</button>
							</th>
						{/each}
					</tr>
				</thead>
				<tbody>
					{#each all ? lines : lines.slice(0, FIRST) as row (row.channelId)}
						<tr animate:flip={{ duration: prefersReducedMotion.current ? 0 : 260 }}>
							<th scope="row">
								<a href={channelPath(row.channelId, row.username)} title={row.name}>
									{#if row.bias}<span aria-hidden="true">{regionFlag(row.bias)}</span>{/if}
									<span class="truncate">{row.name}</span>
								</a>
							</th>
							<td>{row.subscribers === null ? '–' : compact(row.subscribers, locale)}</td>
							<td>{percent(row.err)}</td>
							<td>{percent(row.err24)}</td>
							<td>{percent(row.er)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if rows.length > FIRST}
			<button
				type="button"
				class="nm-pill is-small mt-3"
				aria-expanded={all}
				onclick={() => (all = !all)}
			>
				{all ? m.statsShowFewer() : m.statsShowAll({ count: full(rows.length, locale) })}
			</button>
		{/if}
	{/if}
</Panel>

<style>
	.wait {
		height: 18rem;
		margin-top: 1rem;
		border-radius: 0.8rem;
		background: color-mix(in srgb, var(--muted) 10%, transparent);
	}
	.note {
		max-width: 46rem;
		margin-top: 0.6rem;
		font-size: 0.8rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.readout {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 1.1rem;
		/* Two lines on phones, whatever is pointed at: the plot must not jump. */
		min-height: 4.1rem;
		margin-top: 0.7rem;
		font-size: 0.85rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.readout a {
		display: inline-flex;
		min-width: 0;
		max-width: 100%;
		min-height: 2.75rem;
		flex: 0 1 17rem;
		align-items: center;
		gap: 0.45rem;
		font-size: 1rem;
		font-weight: 800;
		color: var(--strong);
	}
	.readout a:hover {
		color: var(--accent);
	}
	.readout strong {
		font-size: 1.15rem;
		font-weight: 800;
		color: var(--strong);
	}
	.readout b {
		color: var(--strong);
	}
	.frame {
		display: grid;
		grid-template-columns: 2.9rem minmax(0, 1fr);
		margin-top: 0.7rem;
	}
	.scale {
		position: relative;
	}
	.scale span {
		position: absolute;
		left: 0;
		transform: translateY(-50%);
		font-size: 0.72rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.plot {
		position: relative;
		height: 16rem;
		border-bottom: 1px solid var(--line);
		cursor: crosshair;
		touch-action: pan-y;
	}
	.plot:focus-visible {
		border-radius: 0.3rem;
		outline: 2px solid var(--accent);
		outline-offset: 6px;
	}
	.across,
	.down {
		position: absolute;
		border: 0 solid color-mix(in srgb, var(--line) 75%, transparent);
	}
	.across {
		inset-inline: 0;
		border-top-width: 1px;
	}
	.down {
		inset-block: 0;
		border-left-width: 1px;
	}
	.middle {
		position: absolute;
		z-index: 1;
		height: 2px;
		translate: 0 -50%;
		border-radius: 999px;
		background: var(--strong);
		transition: top 300ms ease;
		pointer-events: none;
	}
	.dot {
		position: absolute;
		width: 0.55rem;
		height: 0.55rem;
		translate: -50% -50%;
		border-radius: 999px;
		background: color-mix(in srgb, var(--nm-c1) 62%, transparent);
		box-shadow: 0 0 0 1px var(--card);
		transition: top 300ms ease;
		pointer-events: none;
	}
	/* Off the scale: an open ring at the upper edge. */
	.over {
		border: 2px solid var(--nm-c1);
		background: var(--card);
	}
	.dot.on {
		z-index: 2;
		width: 0.95rem;
		height: 0.95rem;
		background: var(--nm-c2);
		box-shadow:
			0 0 0 2px var(--card),
			0 0 0 4px color-mix(in srgb, var(--nm-c2) 45%, transparent);
	}
	.ticks {
		position: relative;
		grid-column: 2;
		height: 1.3rem;
		margin-top: 0.45rem;
	}
	.ticks span {
		position: absolute;
		transform: translateX(-50%);
		font-size: 0.72rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.key {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.2rem 1rem;
		margin-left: 2.9rem;
		font-size: 0.78rem;
		color: var(--muted);
	}
	.key span {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
	}
	.axis {
		margin-left: auto;
	}
	.middle-key {
		width: 1.2rem;
		height: 2px;
		border-radius: 999px;
		background: var(--strong);
	}
	.sheet {
		margin: 0.8rem -0.5rem 0;
		overflow-x: auto;
	}
	table {
		width: 100%;
		min-width: 27rem;
		border-collapse: collapse;
		font-size: 0.875rem;
	}
	th,
	td {
		border-top: 1px solid color-mix(in srgb, var(--line) 70%, transparent);
		padding: 0 0.5rem;
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	thead th {
		border: 0;
		color: var(--strong);
	}
	th:first-child {
		text-align: left;
	}
	th button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: flex-end;
		gap: 0.25rem;
		font-weight: 700;
	}
	th button span {
		width: 0.7rem;
	}
	th button:hover,
	th a:hover {
		color: var(--accent);
	}
	th a {
		display: inline-flex;
		max-width: min(15rem, 42vw);
		min-height: 2.6rem;
		align-items: center;
		gap: 0.4rem;
		font-weight: 650;
		color: var(--strong);
	}
	th button:focus-visible,
	th a:focus-visible,
	.readout a:focus-visible {
		border-radius: 0.4rem;
		outline: 2px solid var(--accent);
	}
	@media (width >= 48rem) {
		.readout {
			min-height: 2.75rem;
		}
		.plot {
			height: 20rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.dot {
			animation: land 320ms ease-out backwards;
			animation-delay: var(--turn);
		}
		.wait {
			animation: breathe 1.4s ease-in-out infinite alternate;
		}
	}
	@keyframes land {
		from {
			opacity: 0;
			transform: scale(0.2);
		}
	}
	@keyframes breathe {
		to {
			opacity: 0.45;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.dot,
		.middle {
			transition: none;
		}
	}
</style>
