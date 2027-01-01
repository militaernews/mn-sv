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

<section aria-labelledby="intel-pace">
	<h2
		id="intel-pace"
		class="[font-family:var(--font-display)] text-[1.3rem] font-extrabold tracking-[-0.01em] text-strong"
	>
		{m.intelPace()}
	</h2>
	{#if pace}
		<p
			class="mt-[0.4rem] flex flex-wrap items-baseline gap-x-[0.6rem] gap-y-[0.2rem] text-[0.9rem] text-ink"
		>
			<strong class="text-[2rem] leading-[1.1] font-extrabold tabular-nums text-strong"
				>{full(pace.week, locale)}</strong
			>
			<span>{m.intelPaceWeek()}</span>
			{#if pace.change !== null}<ChangeMark value={pace.change} />{/if}
		</p>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
		<div
			class="relative mt-4 flex h-36 border-b border-line touch-pan-y"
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
				<span
					class={[
						'flex min-w-0 flex-1 items-end px-px',
						at !== null && at !== index && 'opacity-45'
					]}
				>
					<span
						class={[
							'w-full rounded-t-[3px] [transition:height_300ms_ease,opacity_120ms_ease] motion-reduce:transition-none',
							day >= today
								? 'bg-[repeating-linear-gradient(-45deg,var(--accent)_0_2px,color-mix(in_oklab,var(--accent)_35%,var(--card))_2px_5px)]'
								: 'bg-accent'
						]}
						style:height="{Math.max(1.5, (posts / most) * 100)}%"
					></span>
				</span>
			{/each}
			<span
				class="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-strong opacity-55"
				style:bottom="{(pace.mean / most) * 100}%"
			></span>
			{#if shown && at !== null}
				<p
					class="pointer-events-none absolute bottom-[calc(100%_+_0.4rem)] z-[2] grid w-36 -translate-x-1/2 rounded-[0.7rem] border border-line bg-card px-[0.7rem] py-[0.45rem] text-[0.78rem] leading-[1.4] text-ink shadow-[0_6px_20px_rgb(0_0_0_/_0.18)]"
					style:left="clamp(4.5rem, {((at + 0.5) / days.length) * 100}%, calc(100% - 4.5rem))"
					aria-hidden="true"
				>
					{date(shown.day)}
					<strong class="text-[0.925rem] tabular-nums text-strong"
						>{m.intelPostsCount({ count: full(shown.posts, locale) })}</strong
					>
					<span>{m.statsForwards()}: {full(shown.forwards, locale)}</span>
				</p>
			{/if}
		</div>
		<p
			class="mt-[0.4rem] flex justify-between gap-3 text-xs tabular-nums text-muted"
			aria-hidden="true"
		>
			<span>{date(days[0].day)}</span>
			<span
				class="before:mr-[0.35rem] before:inline-block before:w-[1.1rem] before:border-t-[1.5px] before:border-dashed before:border-strong before:align-middle before:opacity-60 before:content-['']"
				>{m.intelPaceMean({ count: full(Math.round(pace.mean), locale) })}</span
			>
			<span>{days.at(-1)!.day >= today ? m.intelTalkingToday() : date(days.at(-1)!.day)}</span>
		</p>
	{:else}
		<p class="mt-[0.3rem] max-w-[44rem] text-[0.925rem] leading-[1.5] text-muted">
			{m.feedNoData()}
		</p>
	{/if}
</section>
