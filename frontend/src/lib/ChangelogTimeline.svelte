<script lang="ts">
	/** Every day of the changelog as a bar, the oldest on the left. The row is a slider: moving
	 *  it takes the page to that day, and while reading it shows where one is. */
	import IconChevronLeft from '~icons/lucide/chevron-left';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import { stopAt } from './changelogView.js';
	import { formatDate } from './date.js';
	import { m } from './paraglide/messages.js';

	interface Bar {
		date: string;
		added: number;
		fixed: number;
	}

	let {
		days,
		at,
		since = null,
		onseek,
		element = $bindable()
	}: {
		/** All days, oldest first; the counts follow the filters. */
		days: readonly Bar[];
		/** The day being read. */
		at: string;
		/** Days after this one are new to the reader. */
		since?: string | null;
		/** A day was picked; `settled` is false while the handle still moves. */
		onseek: (date: string, settled: boolean) => void;
		element?: HTMLElement;
	} = $props();

	const count = (day: Bar) => day.added + day.fixed;
	const index = $derived(
		Math.max(
			0,
			days.findIndex((day) => day.date === at)
		)
	);
	const filled = $derived(days.map((day) => count(day) > 0));
	const most = $derived(Math.max(1, ...days.map(count)));
	/** How many bars each year takes up. */
	const years = $derived.by(() => {
		const list: { year: string; bars: number }[] = [];
		for (const { date } of days) {
			const year = date.slice(0, 4);
			const last = list.at(-1);
			if (last?.year === year) last.bars++;
			else list.push({ year, bars: 1 });
		}
		return list;
	});

	const words = (day: Bar) =>
		[
			formatDate(day.date),
			day.added && m.homeUpdateNew({ count: day.added }),
			day.fixed && m.homeUpdateFixed({ count: day.fixed })
		]
			.filter(Boolean)
			.join(', ');

	/** The day a click would lead to, while the mouse is over the bars. */
	let peek = $state<number | null>(null);
	const shown = $derived(days[peek ?? index]);

	/** Half of it is where the slider's first and last stop lie, so the bars start there. */
	const HANDLE = 14;
	function aim(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (event.pointerType !== 'mouse' || event.buttons) {
			peek = null;
			return;
		}
		const box = event.currentTarget.getBoundingClientRect();
		const share = (event.clientX - box.left - HANDLE / 2) / (box.width - HANDLE);
		const bar = Math.round(share * (days.length - 1));
		peek = stopAt(filled, index, Math.min(Math.max(bar, 0), days.length - 1));
	}

	function slide(event: Event & { currentTarget: HTMLInputElement }, settled: boolean) {
		const input = event.currentTarget;
		const next = stopAt(filled, index, Number(input.value));
		// A day without anything to show is skipped, so the handle must follow.
		input.value = String(next);
		onseek(days[next].date, settled);
	}

	const older = $derived(index > 0 ? stopAt(filled, index, index - 1) : index);
	const newer = $derived(index < days.length - 1 ? stopAt(filled, index, index + 1) : index);
</script>

<div class="day-slider" bind:this={element}>
	<p class={['now', peek !== null && 'is-peek']}>
		<strong>{formatDate(shown.date)}</strong>
		<span>
			{#if shown.added}{m.homeUpdateNew({ count: shown.added })}{/if}
			{#if shown.added && shown.fixed}<i aria-hidden="true">·</i>{/if}
			{#if shown.fixed}{m.homeUpdateFixed({ count: shown.fixed })}{/if}
		</span>
	</p>
	<div class="chart">
		<div class="strip" style:--handle="{HANDLE}px" style:--n={days.length}>
			<div class="bars" aria-hidden="true">
				{#each days as day, i (day.date)}
					<span
						class={[since && day.date <= since && 'is-known', i === peek && 'is-peek']}
						style:--h={count(day) ? Math.max(count(day) / most, 0.06) : 0}
						style:--i={i}
					></span>
				{/each}
			</div>
			<input
				type="range"
				min="0"
				max={days.length - 1}
				value={index}
				aria-label={m.changelogTimeline()}
				aria-valuetext={words(days[index])}
				title={m.changelogTimelineHint()}
				oninput={(event) => slide(event, false)}
				onchange={(event) => slide(event, true)}
				onpointermove={aim}
				onpointerleave={() => (peek = null)}
			/>
		</div>
		<div class="years" style:--n={days.length} aria-hidden="true">
			{#each years as { year, bars } (year)}
				<span style:grid-column="span {bars}"><b>{year}</b></span>
			{/each}
		</div>
	</div>
	<div class="turns">
		<button
			type="button"
			aria-label={m.changelogOlder()}
			title={m.changelogOlder()}
			disabled={older === index}
			onclick={() => onseek(days[older].date, true)}
		>
			<IconChevronLeft class="size-5" aria-hidden="true" />
		</button>
		<button
			type="button"
			aria-label={m.changelogNewer()}
			title={m.changelogNewer()}
			disabled={newer === index}
			onclick={() => onseek(days[newer].date, true)}
		>
			<IconChevronRight class="size-5" aria-hidden="true" />
		</button>
	</div>
</div>

<style>
	.day-slider {
		position: sticky;
		top: calc(var(--site-header) + 0.5rem);
		z-index: 20;
		display: grid;
		gap: 0.15rem 1rem;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--bg-glass);
		padding: 0.5rem 0.75rem 0.55rem;
		backdrop-filter: blur(14px);
	}
	.now {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.75rem;
		font-size: 0.8125rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.now strong {
		font-size: 0.9375rem;
		font-weight: 800;
		white-space: nowrap;
		color: var(--strong);
	}
	.now.is-peek strong {
		color: var(--accent);
	}
	.now i {
		font-style: normal;
	}
	.chart {
		min-width: 0;
	}
	.strip {
		position: relative;
		height: 2.25rem;
		border-bottom: 1px solid var(--line);
	}
	.bars {
		/* One bar per stop of the slider, each centred below the handle at that stop. */
		--from: calc((var(--handle) - (100% - var(--handle)) / (var(--n) - 1)) / 2);
		position: absolute;
		inset: 0 var(--from);
		display: flex;
	}
	.bars span {
		flex: 1 1 0;
		min-width: 0;
		background: var(--accent);
		clip-path: inset(calc((1 - var(--h)) * 100%) 14% 0 14% round 2px 2px 0 0);
	}
	.bars .is-known {
		background: color-mix(in srgb, var(--muted) 65%, transparent);
	}
	.bars .is-peek {
		background: var(--strong);
	}
	input {
		position: absolute;
		top: 50%;
		left: 0;
		width: 100%;
		height: 2.75rem;
		margin: 0;
		translate: 0 -50%;
		border-radius: 0.4rem;
		appearance: none;
		background: transparent;
		cursor: pointer;
	}
	input:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 4px;
	}
	input::-webkit-slider-runnable-track {
		height: 100%;
		background: transparent;
	}
	input::-webkit-slider-thumb {
		appearance: none;
		width: 14px;
		height: 2.25rem;
		margin-top: 0.25rem;
		border: 2px solid var(--strong);
		border-radius: 5px;
		background: color-mix(in srgb, var(--strong) 14%, transparent);
		cursor: grab;
	}
	input:active::-webkit-slider-thumb {
		cursor: grabbing;
	}
	input::-moz-range-track {
		height: 100%;
		background: transparent;
	}
	input::-moz-range-thumb {
		box-sizing: border-box;
		width: 14px;
		height: 2.25rem;
		border: 2px solid var(--strong);
		border-radius: 5px;
		background: color-mix(in srgb, var(--strong) 14%, transparent);
		cursor: grab;
	}
	.years,
	.turns {
		display: none;
	}
	@media (min-width: 640px) {
		.day-slider {
			grid-template-columns: 9.5rem minmax(0, 1fr) auto;
			align-items: center;
			padding: 0.5rem 0.5rem 0.4rem 1rem;
		}
		.now {
			flex-direction: column;
			gap: 0;
		}
		.years {
			display: grid;
			grid-template-columns: repeat(var(--n), minmax(0, 1fr));
			height: 1rem;
		}
		.years span {
			container-type: inline-size;
			border-left: 1px solid var(--line);
			padding-left: 0.25rem;
			font-size: 0.6875rem;
			line-height: 1rem;
			color: var(--muted);
		}
		.years b {
			font-weight: 600;
		}
		/* A year with only a few days has no room for its number. */
		@container (max-width: 1.6rem) {
			.years b {
				display: none;
			}
		}
		.turns {
			display: flex;
		}
		button {
			display: grid;
			place-items: center;
			width: 2.75rem;
			height: 2.75rem;
			border-radius: 999px;
			color: var(--muted);
			transition:
				background-color 150ms ease,
				color 150ms ease,
				transform 150ms ease;
		}
		button:hover:not(:disabled) {
			background: var(--accent-soft);
			color: var(--accent);
		}
		button:active:not(:disabled) {
			transform: scale(0.94);
		}
		button:disabled {
			opacity: 0.35;
		}
	}
	/* A phone on its side has no height to give away. */
	@media (max-height: 30rem) {
		.day-slider {
			position: static;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.bars span {
			transition:
				clip-path 260ms cubic-bezier(0.22, 1, 0.36, 1) calc(var(--i) * 1.5ms),
				background-color 150ms ease;
		}
		@starting-style {
			.bars span {
				clip-path: inset(100% 14% 0 14% round 2px 2px 0 0);
			}
		}
	}
	@media (prefers-reduced-motion: reduce) {
		button {
			transition: none;
		}
		button:active:not(:disabled) {
			transform: none;
		}
	}
</style>
