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

<section class="history" aria-labelledby="nm-versus-history">
	<h2 id="nm-versus-history">{m.nmVersusHistory()}</h2>
	{#if rows.length < 3}
		<p class="note">{m.nmVersusShort()}</p>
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
		<p class="readout">
			<b>{monthLabel(rows[at].month, locale)}</b>
			{#each SIDES as side (side)}
				<span>
					<i class={[side]} aria-hidden="true"></i>
					<span class="name">{names[side]}</span>
					<strong>{write(side, at)}</strong>
				</span>
			{/each}
		</p>
		<div class="frame">
			<div class="scale" aria-hidden="true">
				{#each [1, 0.5, 0] as share (share)}
					<span style:top="{(1 - share) * 100}%">{axis(top * share)}</span>
				{/each}
			</div>
			<div
				class="plot"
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
				<svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
					{#each [0, 50, 100] as line (line)}
						<line x1="0" x2="300" y1={line} y2={line} />
					{/each}
					{#each lines as { side, paths } (side)}
						{#each paths as path (path)}
							<polyline class={[side]} points={path} />
						{/each}
					{/each}
				</svg>
				<span class="cross" style:left="{x(at)}%" aria-hidden="true"></span>
				{#each SIDES as side (side)}
					{const value = $derived(read(side, at))}
					{#if value !== null}
						<span
							class={['spot', side]}
							style:left="{x(at)}%"
							style:top="{y(value)}%"
							aria-hidden="true"
						></span>
					{/if}
				{/each}
			</div>
			<div class="years" aria-hidden="true">
				{#each ticks as tick (tick.key)}
					<span style:left="{x(tick.index)}%">{tick.label}</span>
				{/each}
			</div>
		</div>
		<details>
			<summary>{m.nmEngTable()}</summary>
			<!-- A region that scrolls has to be reachable by keyboard. -->
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="sheet" role="region" tabindex="0" aria-label={m.nmVersusHistory()}>
				<table>
					<thead>
						<tr>
							<th scope="col">{m.nmVersusMonth()}</th>
							<th scope="col">{names.a}</th>
							<th scope="col">{names.b}</th>
						</tr>
					</thead>
					<tbody>
						{#each rows.toReversed() as row (row.month)}
							<tr>
								<th scope="row">{monthLabel(row.month, locale)}</th>
								<td>{row.a === null ? '–' : full(row.a, locale)}</td>
								<td>{row.b === null ? '–' : full(row.b, locale)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</details>
	{/if}
</section>

<style>
	.history {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 1.1rem 1rem;
	}
	h2 {
		margin-bottom: 0.7rem;
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	.note {
		font-size: 0.875rem;
		color: var(--muted);
	}
	.readout {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.15rem 1rem;
		margin-top: 0.8rem;
		font-size: 0.875rem;
	}
	.readout > b {
		min-width: 5.5rem;
		color: var(--strong);
	}
	.readout > span {
		display: inline-flex;
		min-width: 0;
		max-width: 100%;
		align-items: baseline;
		gap: 0.4rem;
	}
	.readout i {
		width: 0.9rem;
		height: 0.2rem;
		flex: none;
		align-self: center;
		border-radius: 999px;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--muted);
	}
	.readout strong {
		min-width: 3ch;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	i.a {
		background: var(--nm-c1);
	}
	i.b {
		background: var(--nm-c2);
	}
	.frame {
		display: grid;
		grid-template-columns: 2.6rem minmax(0, 1fr);
		margin-top: 1rem;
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
		height: 12rem;
		cursor: crosshair;
		border-radius: 0.3rem;
		touch-action: pan-y;
	}
	.plot:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 6px;
	}
	svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	line {
		stroke: var(--line);
		vector-effect: non-scaling-stroke;
	}
	polyline {
		fill: none;
		stroke: var(--nm-c1);
		stroke-width: 2px;
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}
	polyline.b {
		stroke: var(--nm-c2);
	}
	.cross {
		position: absolute;
		inset-block: 0;
		width: 1px;
		background: var(--muted);
		opacity: 0.6;
		pointer-events: none;
	}
	.spot {
		position: absolute;
		width: 0.7rem;
		height: 0.7rem;
		translate: -50% -50%;
		border: 2px solid var(--card);
		border-radius: 999px;
		background: var(--nm-c1);
		pointer-events: none;
	}
	.spot.b {
		background: var(--nm-c2);
	}
	.years {
		position: relative;
		grid-column: 2;
		height: 1.3rem;
		margin-top: 0.4rem;
	}
	.years span {
		position: absolute;
		font-size: 0.72rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	details {
		margin-top: 0.4rem;
		font-size: 0.85rem;
	}
	summary {
		display: inline-flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		font-weight: 700;
		color: var(--accent);
	}
	.sheet {
		max-height: 18rem;
		overflow: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
	}
	th,
	td {
		border-top: 1px solid var(--line);
		padding: 0.35rem 0.5rem;
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	th:first-child {
		text-align: left;
		font-weight: 600;
	}
	thead th {
		position: sticky;
		top: 0;
		border: 0;
		background: var(--card);
		color: var(--strong);
	}
	@media (width >= 48rem) {
		.history {
			padding: 1.35rem 1.5rem;
		}
		.plot {
			height: 15rem;
		}
	}
	/* The lines appear from the first month to the last. */
	@media (prefers-reduced-motion: no-preference) {
		svg {
			animation: draw 900ms ease-out;
		}
	}
	@keyframes draw {
		from {
			clip-path: inset(-10px 100% -10px -10px);
		}
		to {
			clip-path: inset(-10px);
		}
	}
</style>
