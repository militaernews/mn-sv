<script lang="ts">
	/** Posts per day of the last month, with the average as a line to compare with. */
	import { formatDateUtc } from '../date.js';
	import { localeState } from '../locale.svelte.js';
	import { full } from '../newsmix/format.js';
	import { m } from '../paraglide/messages.js';
	import ChangeMark from './ChangeMark.svelte';
	import { paceOf, wholeDays, type Day } from './reports.js';

	let { daily, now }: { daily: Day[]; now: number } = $props();

	const locale = $derived(localeState.value);
	const days = $derived(wholeDays(daily));
	const today = $derived(Math.floor(now / 86_400_000) * 86_400);
	const pace = $derived(paceOf(days, today));
	const most = $derived(Math.max(1, ...days.map(({ posts }) => posts)));
	const date = (day: number) => formatDateUtc(day * 1000);

	let at = $state<number | null>(null);
	const shown = $derived(at === null ? undefined : days[at]);
	function point(event: PointerEvent & { currentTarget: HTMLElement }) {
		const { left, width } = event.currentTarget.getBoundingClientRect();
		const index = Math.floor(((event.clientX - left) / width) * days.length);
		at = Math.min(Math.max(index, 0), days.length - 1);
	}
	function key(event: KeyboardEvent) {
		const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
		if (!step) return;
		event.preventDefault();
		at = Math.min(Math.max((at ?? days.length) + step, 0), days.length - 1);
	}
</script>

<section class="pace" aria-labelledby="intel-pace">
	<h2 id="intel-pace" class="i-h2">{m.intelPace()}</h2>
	{#if pace}
		<p class="lately">
			<strong>{full(pace.week, locale)}</strong>
			<span>{m.intelPaceWeek()}</span>
			{#if pace.change !== null}<ChangeMark value={pace.change} />{/if}
		</p>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
		<div
			class="columns"
			role="img"
			tabindex="0"
			aria-label="{m.intelSparkLabel()}. {shown
				? `${date(shown.day)}: ${full(shown.posts, locale)}`
				: `${m.statsBusiestDay()}: ${date(pace.peak.day)}, ${full(pace.peak.posts, locale)}`}"
			onpointermove={point}
			onpointerdown={point}
			onpointerleave={() => (at = null)}
			onblur={() => (at = null)}
			onkeydown={key}
		>
			{#each days as { day, posts }, index (day)}
				<span class={{ on: at === index, off: at !== null && at !== index }}>
					<span
						class={{ running: day >= today }}
						style:height="{Math.max(1.5, (posts / most) * 100)}%"
					></span>
				</span>
			{/each}
			<span class="mean" style:bottom="{(pace.mean / most) * 100}%"></span>
			{#if shown && at !== null}
				<p
					class="tip"
					style:left="clamp(4.5rem, {((at + 0.5) / days.length) * 100}%, calc(100% - 4.5rem))"
					aria-hidden="true"
				>
					{date(shown.day)}
					<strong>{m.intelPostsCount({ count: full(shown.posts, locale) })}</strong>
					<span>{m.statsForwards()}: {full(shown.forwards, locale)}</span>
				</p>
			{/if}
		</div>
		<p class="axis" aria-hidden="true">
			<span>{date(days[0].day)}</span>
			<span class="key">{m.intelPaceMean({ count: full(Math.round(pace.mean), locale) })}</span>
			<span>{days.at(-1)!.day >= today ? m.intelTalkingToday() : date(days.at(-1)!.day)}</span>
		</p>
	{:else}
		<p class="i-lead">{m.feedNoData()}</p>
	{/if}
</section>

<style>
	.lately {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.2rem 0.6rem;
		margin-top: 0.4rem;
		font-size: 0.9rem;
		color: var(--ink);
	}
	.lately strong {
		font-size: 2rem;
		font-weight: 800;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.columns {
		position: relative;
		display: flex;
		height: 9rem;
		margin-top: 1rem;
		border-bottom: 1px solid var(--line);
		touch-action: pan-y;
	}
	.columns > span:not(.mean) {
		display: flex;
		min-width: 0;
		flex: 1;
		align-items: flex-end;
		padding-inline: 1px;
	}
	.columns > span > span {
		width: 100%;
		border-radius: 3px 3px 0 0;
		background: var(--accent);
		transition:
			height 300ms ease,
			opacity 120ms ease;
	}
	/* Today is not over yet. */
	.columns .running {
		background: repeating-linear-gradient(
			-45deg,
			var(--accent) 0 2px,
			color-mix(in oklab, var(--accent) 35%, var(--card)) 2px 5px
		);
	}
	.off > span {
		opacity: 0.45;
	}
	.mean {
		position: absolute;
		inset-inline: 0;
		border-top: 1.5px dashed var(--strong);
		opacity: 0.55;
		pointer-events: none;
	}
	.tip {
		position: absolute;
		bottom: calc(100% + 0.4rem);
		z-index: 2;
		display: grid;
		width: 9rem;
		transform: translateX(-50%);
		border: 1px solid var(--line);
		border-radius: 0.7rem;
		background: var(--card);
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.18);
		padding: 0.45rem 0.7rem;
		font-size: 0.78rem;
		line-height: 1.4;
		pointer-events: none;
		color: var(--ink);
	}
	.tip strong {
		font-size: 0.925rem;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.axis {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		margin-top: 0.4rem;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.key::before {
		content: '';
		display: inline-block;
		width: 1.1rem;
		margin-right: 0.35rem;
		border-top: 1.5px dashed var(--strong);
		opacity: 0.6;
		vertical-align: middle;
	}
	@media (prefers-reduced-motion: reduce) {
		.columns > span > span {
			transition: none;
		}
	}
</style>
