<script lang="ts">
	/** Posts per month of two channels as two lines on one axis. The other scale measures each
	 *  channel by its own best month, so a small one can be read next to a large one. */
	import FilterChips from '#lib/FilterChips.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { pairMonths } from '#lib/newsmix/compare.js';
	import { bucketStart, linePaths, niceMax } from '#lib/newsmix/engagement.js';
	import { compact, full } from '#lib/newsmix/format.js';
	import { bucketTicks, monthLabel } from '#lib/newsmix/history.js';
	import type { HistoryMonth } from '#lib/newsmix/types.js';

	interface Props {
		a: HistoryMonth[];
		b: HistoryMonth[];
		names: { a: string; b: string };
	}
	let { a, b, names }: Props = $props();

	const SIDES = ['a', 'b'] as const;
	type Side = (typeof SIDES)[number];
	const locale = $derived(localeState.value);

	/** Full months only: the running one would look like a collapse. */
	const running = bucketStart(Date.now() / 1000, 'month');
	const rows = $derived(pairMonths(a, b).filter((row) => row.month < running));
	const peaks = $derived({
		a: Math.max(1, ...rows.map((row) => row.a ?? 0)),
		b: Math.max(1, ...rows.map((row) => row.b ?? 0))
	});

	let scale = $state<'posts' | 'peak'>('posts');
	const read = $derived((side: Side, at: number) => {
		const value = rows[at]?.[side] ?? null;
		return value === null || scale === 'posts' ? value : (value / peaks[side]) * 100;
	});
	const top = $derived(scale === 'peak' ? 100 : niceMax(Math.max(peaks.a, peaks.b)));
	const lines = $derived(
		SIDES.map((side) => ({
			side,
			paths: linePaths(
				rows.map((_, i) => read(side, i)),
				top,
				300,
				100
			)
		}))
	);
	const axis = (value: number) =>
		scale === 'peak' ? `${full(value, locale)}%` : compact(value, locale);
	const write = $derived((side: Side, at: number) => {
		const value = read(side, at);
		if (value === null) return '–';
		return scale === 'peak' ? `${full(Math.round(value), locale)}%` : full(value, locale);
	});

	/** Years below the plot, without the ones that would touch their neighbour. */
	const ticks = $derived.by(() => {
		const all = bucketTicks(
			rows.map((row) => ({ month: row.month, posts: 0 })),
			'month',
			locale
		);
		const room = rows.length / 7;
		return all.filter((tick, i) => {
			const next = all[i + 1]?.index ?? rows.length + room;
			return next - tick.index >= room || i === all.length - 1;
		});
	});

	/** The month under the pointer or the keyboard, else the latest. */
	let pointed = $state<number | null>(null);
	const at = $derived(Math.min(pointed ?? rows.length - 1, rows.length - 1));
	const x = (i: number) => (rows.length > 1 ? (i / (rows.length - 1)) * 100 : 50);
	const y = (value: number) => 100 - (value / top) * 100;

	function point(event: PointerEvent) {
		const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
		const share = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
		pointed = Math.round(share * (rows.length - 1));
	}

	function onkeydown(event: KeyboardEvent) {
		const steps: Record<string, number> = {
			ArrowLeft: at - 1,
			ArrowRight: at + 1,
			PageUp: at - 12,
			PageDown: at + 12,
			Home: 0,
			End: rows.length - 1
		};
		if (!(event.key in steps)) return;
		event.preventDefault();
		pointed = Math.min(rows.length - 1, Math.max(0, steps[event.key]));
	}
</script>

<section
	class="min-w-0 rounded-[1.1rem] border border-line bg-card px-4 py-[1.1rem] md:px-6 md:py-[1.35rem]"
	aria-labelledby="nm-versus-history"
>
	<h2 id="nm-versus-history" class="mb-[0.7rem] text-[1.05rem] font-extrabold text-strong">
		{m.nmVersusHistory()}
	</h2>
	{#if rows.length < 3}
		<p class="text-[0.875rem] text-muted">{m.nmVersusShort()}</p>
	{:else}
		<FilterChips
			label={m.nmVersusScale()}
			options={[
				{ id: 'posts', label: m.nmVersusSame() },
				{ id: 'peak', label: m.nmVersusPeak() }
			]}
			small
			bind:value={scale}
		/>
		<p class="mt-[0.8rem] flex flex-wrap items-baseline gap-x-4 gap-y-[0.15rem] text-[0.875rem]">
			<b class="min-w-[5.5rem] text-strong">{monthLabel(rows[at].month, locale)}</b>
			{#each SIDES as side (side)}
				<span class="inline-flex min-w-0 max-w-full items-baseline gap-[0.4rem]">
					<i
						class={[
							'h-[0.2rem] w-[0.9rem] flex-none self-center rounded-full',
							side === 'a' ? 'bg-[var(--nm-c1)]' : 'bg-[var(--nm-c2)]'
						]}
						aria-hidden="true"
					></i>
					<span class="overflow-hidden text-ellipsis whitespace-nowrap text-muted"
						>{names[side]}</span
					>
					<strong class="min-w-[3ch] tabular-nums text-strong">{write(side, at)}</strong>
				</span>
			{/each}
		</p>
		<div class="mt-4 grid grid-cols-[2.6rem_minmax(0,1fr)]">
			<div class="relative" aria-hidden="true">
				{#each [1, 0.5, 0] as share (share)}
					<span
						class="absolute left-0 -translate-y-1/2 text-[0.72rem] tabular-nums text-muted"
						style:top="{(1 - share) * 100}%">{axis(top * share)}</span
					>
				{/each}
			</div>
			<div
				class="relative h-48 cursor-crosshair rounded-[0.3rem] touch-pan-y focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[6px] md:h-60"
				role="slider"
				tabindex="0"
				aria-label={m.nmVersusHistory()}
				aria-valuemin={0}
				aria-valuemax={rows.length - 1}
				aria-valuenow={at}
				aria-valuetext="{monthLabel(rows[at].month, locale)}, {names.a}: {write(
					'a',
					at
				)}, {names.b}: {write('b', at)}"
				onpointermove={point}
				onpointerdown={point}
				onpointerleave={(event) => event.pointerType === 'mouse' && (pointed = null)}
				{onkeydown}
			>
				<svg
					class="block h-full w-full overflow-visible motion-safe:animate-[nm-versus-history-draw_900ms_ease-out]"
					viewBox="0 0 300 100"
					preserveAspectRatio="none"
					aria-hidden="true"
				>
					{#each [0, 50, 100] as line (line)}
						<line
							class="[stroke:var(--line)] [vector-effect:non-scaling-stroke]"
							x1="0"
							x2="300"
							y1={line}
							y2={line}
						/>
					{/each}
					{#each lines as { side, paths } (side)}
						{#each paths as path (path)}
							<polyline
								class={[
									'fill-none [stroke-width:2px] [stroke-linejoin:round] [stroke-linecap:round] [vector-effect:non-scaling-stroke]',
									side === 'a' ? '[stroke:var(--nm-c1)]' : '[stroke:var(--nm-c2)]'
								]}
								points={path}
							/>
						{/each}
					{/each}
				</svg>
				<span
					class="pointer-events-none absolute inset-y-0 w-px bg-muted opacity-60"
					style:left="{x(at)}%"
					aria-hidden="true"
				></span>
				{#each SIDES as side (side)}
					{const value = $derived(read(side, at))}
					{#if value !== null}
						<span
							class={[
								'pointer-events-none absolute h-[0.7rem] w-[0.7rem] [translate:-50%_-50%] rounded-full border-2 border-card',
								side === 'a' ? 'bg-[var(--nm-c1)]' : 'bg-[var(--nm-c2)]'
							]}
							style:left="{x(at)}%"
							style:top="{y(value)}%"
							aria-hidden="true"
						></span>
					{/if}
				{/each}
			</div>
			<div class="relative col-start-2 mt-[0.4rem] h-[1.3rem]" aria-hidden="true">
				{#each ticks as tick (tick.key)}
					<span
						class="absolute text-[0.72rem] tabular-nums text-muted"
						style:left="{x(tick.index)}%">{tick.label}</span
					>
				{/each}
			</div>
		</div>
		<details class="mt-[0.4rem] text-[0.85rem]">
			<summary class="inline-flex min-h-[2.75rem] cursor-pointer items-center font-bold text-accent"
				>{m.nmEngTable()}</summary
			>
			<!-- A region that scrolls has to be reachable by keyboard. -->
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div
				class="max-h-72 overflow-auto"
				role="region"
				tabindex="0"
				aria-label={m.nmVersusHistory()}
			>
				<table class="w-full border-collapse">
					<thead>
						<tr>
							<th
								scope="col"
								class="sticky top-0 border-0 bg-card px-2 py-[0.35rem] text-left font-semibold tabular-nums text-strong"
								>{m.nmVersusMonth()}</th
							>
							<th
								scope="col"
								class="sticky top-0 border-0 bg-card px-2 py-[0.35rem] text-right tabular-nums text-strong"
								>{names.a}</th
							>
							<th
								scope="col"
								class="sticky top-0 border-0 bg-card px-2 py-[0.35rem] text-right tabular-nums text-strong"
								>{names.b}</th
							>
						</tr>
					</thead>
					<tbody>
						{#each rows.toReversed() as row (row.month)}
							<tr>
								<th
									scope="row"
									class="border-t border-line px-2 py-[0.35rem] text-left font-semibold tabular-nums"
									>{monthLabel(row.month, locale)}</th
								>
								<td class="border-t border-line px-2 py-[0.35rem] text-right tabular-nums"
									>{row.a === null ? '–' : full(row.a, locale)}</td
								>
								<td class="border-t border-line px-2 py-[0.35rem] text-right tabular-nums"
									>{row.b === null ? '–' : full(row.b, locale)}</td
								>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</details>
	{/if}
</section>

<style>
	@keyframes -global-nm-versus-history-draw {
		from {
			clip-path: inset(-10px 100% -10px -10px);
		}
		to {
			clip-path: inset(-10px);
		}
	}
</style>
