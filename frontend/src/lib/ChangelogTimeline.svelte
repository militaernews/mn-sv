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

<div
	class="sticky top-[calc(var(--site-header)+0.5rem)] z-20 grid gap-x-4 gap-y-[0.15rem] rounded-[1.1rem] border border-line bg-glass px-3 pt-2 pb-[0.55rem] backdrop-blur-[14px] sm:grid-cols-[9.5rem_minmax(0,1fr)_auto] sm:items-center sm:pt-2 sm:pr-2 sm:pb-[0.4rem] sm:pl-4"
	bind:this={element}
>
	<p
		class="flex items-baseline justify-between gap-3 text-[0.8125rem] tabular-nums text-muted sm:flex-col sm:gap-0"
	>
		<strong
			class={[
				'text-[0.9375rem] font-extrabold whitespace-nowrap',
				peek !== null ? 'text-accent' : 'text-strong'
			]}>{formatDate(shown.date)}</strong
		>
		<span>
			{#if shown.added}{m.homeUpdateNew({ count: shown.added })}{/if}
			{#if shown.added && shown.fixed}<i aria-hidden="true" class="not-italic">·</i>{/if}
			{#if shown.fixed}{m.homeUpdateFixed({ count: shown.fixed })}{/if}
		</span>
	</p>
	<div class="min-w-0">
		<div
			class="relative h-9 border-b border-line"
			style:--handle="{HANDLE}px"
			style:--n={days.length}
		>
			<div
				class="absolute inset-y-0 right-[var(--from)] left-[var(--from)] flex [--from:calc((var(--handle)_-_(100%_-_var(--handle))_/_(var(--n)_-_1))_/_2)]"
				aria-hidden="true"
			>
				{#each days as day, i (day.date)}
					<span
						class={[
							'min-w-0 flex-1 basis-0 [clip-path:inset(calc((1_-_var(--h))*100%)_14%_0_14%_round_2px_2px_0_0)] motion-safe:[transition:clip-path_260ms_cubic-bezier(0.22,1,0.36,1)_calc(var(--i)*1.5ms),background-color_150ms_ease] motion-safe:starting:[clip-path:inset(100%_14%_0_14%_round_2px_2px_0_0)]',
							i === peek
								? 'bg-strong'
								: since && day.date <= since
									? 'bg-[color-mix(in_srgb,var(--muted)_65%,transparent)]'
									: 'bg-accent'
						]}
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
				class="absolute top-1/2 left-0 m-0 h-11 w-full cursor-pointer appearance-none rounded-[0.4rem] bg-transparent [translate:0_-50%] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-4 focus-visible:outline-accent [&::-moz-range-thumb]:box-border [&::-moz-range-thumb]:h-9 [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:cursor-grab [&::-moz-range-thumb]:rounded-[5px] [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-strong [&::-moz-range-thumb]:bg-[color-mix(in_srgb,var(--strong)_14%,transparent)] [&::-moz-range-track]:h-full [&::-moz-range-track]:bg-transparent [&::-webkit-slider-runnable-track]:h-full [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-thumb]:mt-1 [&::-webkit-slider-thumb]:h-9 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-[5px] [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-strong [&::-webkit-slider-thumb]:bg-[color-mix(in_srgb,var(--strong)_14%,transparent)] [&:active::-webkit-slider-thumb]:cursor-grabbing"
				oninput={(event) => slide(event, false)}
				onchange={(event) => slide(event, true)}
				onpointermove={aim}
				onpointerleave={() => (peek = null)}
			/>
		</div>
		<div
			class="hidden h-4 [grid-template-columns:repeat(var(--n),minmax(0,1fr))] sm:grid"
			style:--n={days.length}
			aria-hidden="true"
		>
			{#each years as { year, bars } (year)}
				<span
					class="@container border-l border-line pl-1 text-[0.6875rem] leading-4 text-muted"
					style:grid-column="span {bars}"
					><b class="font-semibold @max-[1.6rem]:hidden">{year}</b></span
				>
			{/each}
		</div>
	</div>
	<div class="hidden sm:flex">
		<button
			type="button"
			class="grid size-11 place-items-center rounded-full text-muted transition-[background-color,color,transform] duration-150 enabled:hover:bg-accent-soft enabled:hover:text-accent enabled:active:scale-[0.94] disabled:opacity-35 motion-reduce:transition-none motion-reduce:active:scale-100"
			aria-label={m.changelogOlder()}
			title={m.changelogOlder()}
			disabled={older === index}
			onclick={() => onseek(days[older].date, true)}
		>
			<IconChevronLeft class="size-5" aria-hidden="true" />
		</button>
		<button
			type="button"
			class="grid size-11 place-items-center rounded-full text-muted transition-[background-color,color,transform] duration-150 enabled:hover:bg-accent-soft enabled:hover:text-accent enabled:active:scale-[0.94] disabled:opacity-35 motion-reduce:transition-none motion-reduce:active:scale-100"
			aria-label={m.changelogNewer()}
			title={m.changelogNewer()}
			disabled={newer === index}
			onclick={() => onseek(days[newer].date, true)}
		>
			<IconChevronRight class="size-5" aria-hidden="true" />
		</button>
	</div>
</div>
