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
		<div
			class="mt-4 h-72 animate-pulse rounded-[0.6rem] bg-page-2 motion-reduce:animate-none"
			role="status"
		>
			<span class="sr-only">{m.geoLoading()}</span>
		</div>
	{:else if !rows.length}
		<p class="mt-[0.6rem] max-w-[46rem] text-[0.8rem] leading-normal text-muted">
			{m.statsEngagementEmpty()}
		</p>
	{:else if view === 'chart' && shown}
		<div
			class="mt-[0.7rem] flex min-h-[4.1rem] flex-wrap items-center gap-x-[1.1rem] gap-y-0 text-[0.85rem] tabular-nums text-muted md:min-h-11"
		>
			<a
				class="inline-flex min-h-11 max-w-full min-w-0 flex-[0_1_17rem] items-center gap-[0.45rem] text-base font-extrabold text-strong hover:text-accent focus-visible:rounded-[0.4rem] focus-visible:outline-2 focus-visible:outline-accent"
				href={channelPath(shown.channelId, shown.username)}
			>
				{#if shown.bias}<span aria-hidden="true">{regionFlag(shown.bias)}</span>{/if}
				<span class="truncate">{shown.name}</span>
				<IconArrowRight class="size-4 shrink-0" aria-hidden="true" />
			</a>
			<span
				><strong class="text-[1.15rem] font-extrabold text-strong">{percent(shown.value)}</strong>
				{RATES[rate].short()}</span
			>
			<span
				><b class="text-strong">{full(shown.subscribers, locale)}</b>
				{m.nmFigureSubscribers()}</span
			>
			<span>{m.statsReachPlace({ place, total: full(dots.length, locale) })}</span>
		</div>
		<div class="mt-[0.7rem] grid grid-cols-[2.9rem_minmax(0,1fr)]">
			<div class="relative" aria-hidden="true">
				{#each [1, 0.5, 0] as share (share)}
					<span
						class="absolute left-0 -translate-y-1/2 text-[0.72rem] tabular-nums text-muted"
						style:top="{(1 - share) * 100}%">{percent(top * share)}</span
					>
				{/each}
			</div>
			<div
				class="relative h-64 cursor-crosshair touch-pan-y border-b border-line focus-visible:rounded-[0.3rem] focus-visible:outline-2 focus-visible:outline-offset-[6px] focus-visible:outline-accent md:h-80"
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
				{#each [0, 50] as line (line)}<span
						class="absolute inset-x-0 border-t border-[color-mix(in_srgb,var(--line)_75%,transparent)]"
						style:top="{line}%"
					></span>{/each}
				{#each decades(10 ** least, 10 ** most) as tick (tick)}
					<span
						class="absolute inset-y-0 border-l border-[color-mix(in_srgb,var(--line)_75%,transparent)]"
						style:left="{x(tick)}%"
					></span>
				{/each}
				{#each quarters as quarter (quarter.from)}
					<span
						class="pointer-events-none absolute z-[1] h-0.5 -translate-y-1/2 rounded-full bg-strong transition-[top] duration-300 ease-[ease] motion-reduce:transition-none"
						style:left="{x(quarter.from)}%"
						style:width="{x(quarter.to) - x(quarter.from)}%"
						style:top="{y(quarter.median)}%"
					></span>
				{/each}
				{#each dots as dot, i (dot.channelId)}
					<span
						class={[
							'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-[top] duration-300 ease-[ease] motion-reduce:transition-none motion-safe:animate-[nm-reach-land_320ms_ease-out_backwards] motion-safe:[animation-delay:var(--turn)]',
							dot === shown
								? `z-[2] size-[0.95rem] bg-[var(--nm-c2)] shadow-[0_0_0_2px_var(--card),0_0_0_4px_color-mix(in_srgb,var(--nm-c2)_45%,transparent)]${dot.value > top ? ' border-2 border-[var(--nm-c1)]' : ''}`
								: dot.value > top
									? 'size-[0.55rem] border-2 border-[var(--nm-c1)] bg-card shadow-[0_0_0_1px_var(--card)]'
									: 'size-[0.55rem] bg-[color-mix(in_srgb,var(--nm-c1)_62%,transparent)] shadow-[0_0_0_1px_var(--card)]'
						]}
						style:left="{x(dot.subscribers)}%"
						style:top="{y(dot.value)}%"
						style:--turn="{(i / dots.length) * 420}ms"
						title={dot.value > top ? m.statsReachAbove() : undefined}
					></span>
				{/each}
			</div>
			<div class="relative col-start-2 mt-[0.45rem] h-[1.3rem]" aria-hidden="true">
				{#each decades(10 ** least, 10 ** most) as tick (tick)}
					<span
						class="absolute -translate-x-1/2 text-[0.72rem] tabular-nums text-muted"
						style:left="{x(tick)}%">{compact(tick, locale)}</span
					>
				{/each}
			</div>
		</div>
		<p
			class="ml-[2.9rem] flex flex-wrap justify-between gap-x-4 gap-y-[0.2rem] text-[0.78rem] text-muted"
		>
			{#if quarters.length}<span class="inline-flex items-center gap-[0.45rem]"
					><i class="h-0.5 w-[1.2rem] rounded-full bg-strong"></i>{m.statsReachMedian()}</span
				>{/if}
			<span class="ml-auto inline-flex items-center gap-[0.45rem]"
				>{m.statsReachAxis()} <IconArrowRight class="size-3.5" aria-hidden="true" /></span
			>
		</p>
		<p class="mt-[0.6rem] max-w-[46rem] text-[0.8rem] leading-normal text-muted">
			{RATES[rate].hint()}
			{m.statsReachHint()}
		</p>
	{:else}
		<!-- A region that scrolls has to be reachable by keyboard. -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div
			class="mt-[0.8rem] -mx-2 overflow-x-auto"
			role="region"
			tabindex="0"
			aria-labelledby="{id}-caption"
		>
			<table class="w-full min-w-[27rem] border-collapse text-sm">
				<caption id="{id}-caption" class="sr-only"
					>{m.statsEngagementCaption({ days: ranking.days })}</caption
				>
				<thead>
					<tr>
						<th scope="col" class="border-0 px-2 text-left tabular-nums text-strong"
							>{m.statsChannel()}</th
						>
						{#each ['subscribers', 'err', 'err24', 'er'] as const as column (column)}
							{const on = $derived(sorted.by === column)}
							<th
								scope="col"
								class="border-0 px-2 text-right tabular-nums text-strong"
								aria-sort={on ? (sorted.down ? 'descending' : 'ascending') : undefined}
							>
								<button
									type="button"
									class="inline-flex min-h-11 items-center justify-end gap-1 font-bold text-strong hover:text-accent focus-visible:rounded-[0.4rem] focus-visible:outline-2 focus-visible:outline-accent"
									title={column === 'subscribers' ? undefined : RATES[column].name()}
									onclick={() => sort(column)}
								>
									{column === 'subscribers' ? m.nmSubscribers() : RATES[column].short()}
									<span class="w-[0.7rem]" aria-hidden="true"
										>{on ? (sorted.down ? '↓' : '↑') : ''}</span
									>
								</button>
							</th>
						{/each}
					</tr>
				</thead>
				<tbody>
					{#each all ? lines : lines.slice(0, FIRST) as row (row.channelId)}
						<tr animate:flip={{ duration: prefersReducedMotion.current ? 0 : 260 }}>
							<th
								scope="row"
								class="border-t border-[color-mix(in_srgb,var(--line)_70%,transparent)] px-2 text-left tabular-nums"
							>
								<a
									class="inline-flex min-h-[2.6rem] max-w-[min(15rem,42vw)] items-center gap-[0.4rem] text-strong hover:text-accent focus-visible:rounded-[0.4rem] focus-visible:outline-2 focus-visible:outline-accent [font-weight:650]"
									href={channelPath(row.channelId, row.username)}
									title={row.name}
								>
									{#if row.bias}<span aria-hidden="true">{regionFlag(row.bias)}</span>{/if}
									<span class="truncate">{row.name}</span>
								</a>
							</th>
							<td
								class="border-t border-[color-mix(in_srgb,var(--line)_70%,transparent)] px-2 text-right tabular-nums"
								>{row.subscribers === null ? '–' : compact(row.subscribers, locale)}</td
							>
							<td
								class="border-t border-[color-mix(in_srgb,var(--line)_70%,transparent)] px-2 text-right tabular-nums"
								>{percent(row.err)}</td
							>
							<td
								class="border-t border-[color-mix(in_srgb,var(--line)_70%,transparent)] px-2 text-right tabular-nums"
								>{percent(row.err24)}</td
							>
							<td
								class="border-t border-[color-mix(in_srgb,var(--line)_70%,transparent)] px-2 text-right tabular-nums"
								>{percent(row.er)}</td
							>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if rows.length > FIRST}
			<button
				type="button"
				class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5 mt-3"
				aria-expanded={all}
				onclick={() => (all = !all)}
			>
				{all ? m.statsShowFewer() : m.statsShowAll({ count: full(rows.length, locale) })}
			</button>
		{/if}
	{/if}
</Panel>

<style>
	@keyframes -global-nm-reach-land {
		from {
			opacity: 0;
			transform: scale(0.2);
		}
	}
</style>
