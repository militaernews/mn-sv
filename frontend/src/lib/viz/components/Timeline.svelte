<script lang="ts">
	/** When the results were posted. A bar, or a drag across several, shows only those. */
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { roving } from '#lib/roving.js';
	import { kindName } from '../names.js';
	import { kindOf, postedAt, type Mode } from '../search.js';
	import type { SearchHit } from '../SearchHit.js';
	import { joined, sameSpan, spanText, timeline, within, type Span } from '../timeline.js';

	interface Props {
		hits: readonly SearchHit[];
		mode: Mode;
		picked: Span | null;
	}
	let { hits, mode, picked = $bindable() }: Props = $props();

	const locale = $derived(localeState.value);
	const line = $derived(timeline(hits.map(postedAt)));
	const bars = $derived(
		(line?.spans ?? []).map((part) => {
			const inside = hits.filter((hit) => within(postedAt(hit), part));
			const sure = inside.filter((hit) => kindOf(hit.score, mode) !== 'alike').length;
			return { ...part, sure, rest: inside.length - sure, count: inside.length };
		})
	);
	const most = $derived(Math.max(1, ...bars.map(({ count }) => count)));
	const sure = $derived(bars.some((bar) => bar.sure));
	const rest = $derived(bars.some((bar) => bar.rest));
	const text = (part: Span) => spanText(part, line!.step, locale);

	/** Years where they begin; without a new year the two ends. */
	const marks = $derived.by(() => {
		if (!line) return [];
		const years = bars.flatMap((bar, index) => {
			const date = new Date(bar.from);
			if (line.step === 'day' || date.getUTCMonth()) return [];
			return [{ index, text: String(date.getUTCFullYear()) }];
		});
		if (years.length && years.length <= 8) return years;
		return [bars[0], bars[bars.length - 1]].map((bar, at) => ({
			index: at ? bars.length - 1 : 0,
			text: text(bar)
		}));
	});

	let plot = $state<HTMLElement>();
	/** The bar under the pointer or with the focus. */
	let over = $state<number | null>(null);
	/** Where a drag began. */
	let start = $state<number | null>(null);
	const pulled = $derived(
		start === null || over === null || start === over ? null : joined(bars[start], bars[over])
	);
	const lit = $derived(pulled ?? picked);
	const told = $derived.by(() => {
		const part = pulled ?? (over === null ? picked : bars[over]);
		if (!part) return '';
		const found = bars.reduce((sum, bar) => sum + (within(bar.from, part) ? bar.count : 0), 0);
		return `${text(part)} · ${m.vizFound({ count: found })}`;
	});

	const barAt = (event: PointerEvent) => {
		const box = plot!.getBoundingClientRect();
		const at = Math.floor(((event.clientX - box.left) / box.width) * bars.length);
		return Math.min(Math.max(at, 0), bars.length - 1);
	};
	const toggle = (part: Span) => {
		picked = sameSpan(picked, part) ? null : { from: part.from, to: part.to };
	};

	function down(event: PointerEvent) {
		if (event.button) return;
		plot!.setPointerCapture(event.pointerId);
		start = over = barAt(event);
	}
	function up() {
		if (start === null || over === null) return;
		if (pulled) picked = pulled;
		else if (bars[over].count) toggle(bars[over]);
		// Until the pointer moves on, the line above tells about the chosen period.
		start = over = null;
	}
</script>

{#if line && bars.length > 1}
	<section class="min-w-0" aria-labelledby="viz-when">
		<header class="flex flex-wrap items-center gap-x-4 gap-y-0">
			<h3 id="viz-when" class="font-extrabold text-strong">{m.vizTimeline()}</h3>
			{#if sure && rest}
				<ul class="flex flex-wrap gap-x-[0.9rem] text-[0.8rem] text-ink" aria-hidden="true">
					<li
						class="before:mr-[0.4rem] before:inline-block before:size-[0.6rem] before:rounded-[3px] before:bg-accent before:content-['']"
					>
						{kindName(mode === 'words' ? 'text' : 'same', mode)}
					</li>
					<li
						class="rest before:mr-[0.4rem] before:inline-block before:size-[0.6rem] before:rounded-[3px] before:bg-[color-mix(in_srgb,var(--muted)_62%,var(--card))] before:content-['']"
					>
						{kindName('alike', mode)}
					</li>
				</ul>
			{/if}
			<p
				class="flex min-h-11 flex-[1_1_100%] items-center justify-between gap-3 text-sm font-semibold text-ink tabular-nums"
			>
				{#if told}
					<span>{told}</span>
				{:else}
					<span class="quiet font-normal text-muted">{m.vizTimelineHint()}</span>
				{/if}
				{#if picked}
					<button
						type="button"
						class="min-h-11 flex-none font-bold text-accent hover:underline hover:underline-offset-[0.25em]"
						onclick={() => (picked = null)}>{m.vizTimelineClear()}</button
					>
				{/if}
			</p>
		</header>
		<div
			bind:this={plot}
			class={[
				'plot grid h-20 cursor-pointer grid-cols-[repeat(var(--count),minmax(0,1fr))] touch-pan-y border-b border-line outline-none select-none',
				lit && 'picked'
			]}
			role="toolbar"
			{...{ focusgroup: 'toolbar' }}
			tabindex="-1"
			aria-label={m.vizTimeline()}
			style:--count={bars.length}
			onpointerdown={down}
			onpointermove={(event) => (over = barAt(event))}
			onpointerup={up}
			onpointercancel={() => (start = over = null)}
			onpointerleave={() => {
				if (start === null) over = null;
			}}
			{@attach roving()}
		>
			{#each bars as bar, index (bar.from)}
				{const on = $derived(Boolean(lit && within(bar.from, lit)))}
				{#if bar.count}
					<button
						type="button"
						class={[
							'flex min-w-0 flex-col items-center justify-end gap-[2px] transition-colors duration-[120ms] hover:bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-accent motion-reduce:transition-none',
							on
								? 'on rounded-none bg-[color-mix(in_srgb,var(--accent)_12%,transparent)]'
								: 'rounded-t-[0.35rem]'
						]}
						aria-pressed={Boolean(picked && within(bar.from, picked))}
						aria-label="{text(bar)}: {bar.count}"
						onfocus={() => (over = index)}
						onblur={() => (over = null)}
						onclick={(event) => {
							// Pointers are handled above; this is the keyboard.
							if (event.detail) return;
							if (event.shiftKey && picked) picked = joined(picked, bar);
							else toggle(bar);
						}}
					>
						{#if bar.rest}<i
								class={[
									'rest min-h-[5px] w-[min(72%,1.5rem)] shrink bg-[color-mix(in_srgb,var(--muted)_62%,var(--card))] transition-opacity duration-150 first:rounded-t-[4px] motion-reduce:transition-none [height:calc(var(--part)*100%)]',
									lit && !on && 'opacity-35'
								]}
								style:--part={bar.rest / most}
							></i>{/if}
						{#if bar.sure}<i
								class={[
									'min-h-[5px] w-[min(72%,1.5rem)] shrink bg-accent transition-opacity duration-150 first:rounded-t-[4px] motion-reduce:transition-none [height:calc(var(--part)*100%)]',
									lit && !on && 'opacity-35'
								]}
								style:--part={bar.sure / most}
							></i>{/if}
					</button>
				{:else}
					<span
						class={[
							'flex min-w-0 flex-col items-center justify-end gap-[2px] transition-colors duration-[120ms] motion-reduce:transition-none',
							on
								? 'on rounded-none bg-[color-mix(in_srgb,var(--accent)_12%,transparent)]'
								: 'rounded-t-[0.35rem]'
						]}
					></span>
				{/if}
			{/each}
		</div>
		<div class="marks relative h-[1.4rem] text-xs text-muted tabular-nums" aria-hidden="true">
			{#each marks as mark, at (mark.index)}
				<span
					class={[
						'absolute top-[0.3rem] whitespace-nowrap',
						at > 0 && mark.index === bars.length - 1 ? 'end right-0 left-auto' : 'left-[var(--at)]'
					]}
					style:--at="{(mark.index / bars.length) * 100}%">{mark.text}</span
				>
			{/each}
		</div>
	</section>
{/if}
