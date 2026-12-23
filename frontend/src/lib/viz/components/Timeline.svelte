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
	<section aria-labelledby="viz-when">
		<header>
			<h3 id="viz-when">{m.vizTimeline()}</h3>
			{#if sure && rest}
				<ul aria-hidden="true">
					<li>{kindName(mode === 'words' ? 'text' : 'same', mode)}</li>
					<li class="rest">{kindName('alike', mode)}</li>
				</ul>
			{/if}
			<p>
				{#if told}
					<span>{told}</span>
				{:else}
					<span class="quiet">{m.vizTimelineHint()}</span>
				{/if}
				{#if picked}
					<button type="button" onclick={() => (picked = null)}>{m.vizTimelineClear()}</button>
				{/if}
			</p>
		</header>
		<div
			bind:this={plot}
			class={['plot', lit && 'picked']}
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
						class={{ on }}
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
						{#if bar.rest}<i class="rest" style:--part={bar.rest / most}></i>{/if}
						{#if bar.sure}<i style:--part={bar.sure / most}></i>{/if}
					</button>
				{:else}
					<span class={{ on }}></span>
				{/if}
			{/each}
		</div>
		<div class="marks" aria-hidden="true">
			{#each marks as mark, at (mark.index)}
				<span
					class={{ end: at > 0 && mark.index === bars.length - 1 }}
					style:--at="{(mark.index / bars.length) * 100}%">{mark.text}</span
				>
			{/each}
		</div>
	</section>
{/if}

<style>
	section {
		min-width: 0;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 1rem;
	}
	h3 {
		font-weight: 800;
		color: var(--strong);
	}
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.9rem;
		font-size: 0.8rem;
		color: var(--ink);
	}
	li::before {
		content: '';
		display: inline-block;
		width: 0.6rem;
		height: 0.6rem;
		margin-right: 0.4rem;
		border-radius: 3px;
		background: var(--accent);
	}
	p {
		display: flex;
		flex: 1 1 100%;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		min-height: 2.75rem;
		font-size: 0.875rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
	}
	.quiet {
		font-weight: 400;
		color: var(--muted);
	}
	p button {
		min-height: 2.75rem;
		flex: none;
		font-weight: 700;
		color: var(--accent);
	}
	p button:hover {
		text-decoration: underline;
		text-underline-offset: 0.25em;
	}
	.plot {
		display: grid;
		height: 5rem;
		grid-template-columns: repeat(var(--count), minmax(0, 1fr));
		border-bottom: 1px solid var(--line);
		cursor: pointer;
		outline: none;
		touch-action: pan-y;
		user-select: none;
	}
	.plot > * {
		display: flex;
		min-width: 0;
		flex-direction: column;
		justify-content: flex-end;
		align-items: center;
		gap: 2px;
		border-radius: 0.35rem 0.35rem 0 0;
		transition: background-color 120ms;
	}
	.plot > button:hover,
	.plot > .on {
		background: color-mix(in srgb, var(--accent) 12%, transparent);
	}
	.plot > .on {
		border-radius: 0;
	}
	.plot > button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -1px;
	}
	i {
		width: min(72%, 1.5rem);
		height: calc(var(--part) * 100%);
		min-height: 5px;
		flex-shrink: 1;
		background: var(--accent);
		transition: opacity 150ms;
	}
	i:first-child {
		border-radius: 4px 4px 0 0;
	}
	i.rest,
	li.rest::before {
		background: color-mix(in srgb, var(--muted) 62%, var(--card));
	}
	.picked > :not(.on) i {
		opacity: 0.35;
	}
	.marks {
		position: relative;
		height: 1.4rem;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.marks span {
		position: absolute;
		top: 0.3rem;
		left: var(--at);
		white-space: nowrap;
	}
	.marks .end {
		right: 0;
		left: auto;
	}
	@media (prefers-reduced-motion: reduce) {
		.plot > *,
		i {
			transition: none;
		}
	}
</style>
