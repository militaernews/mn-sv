<script lang="ts">
	/** What each level contains, as a list to tick. The bar on top answers at once with the
	 *  lowest level that covers everything. */
	import type { Snippet } from 'svelte';
	import IconCheck from '~icons/lucide/check';
	import IconMinus from '~icons/lucide/minus';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { Plan } from '#lib/plans.js';
	import type { Lang } from '#lib/projects.js';
	import { EXTRA_NEEDS, OPEN_NEEDS, TOOL_NEEDS, type Need } from './needs.js';
	import { NEEDS, includes, type NeedId } from './planFit.js';

	let {
		needs = $bindable(),
		uses = $bindable(),
		limit,
		most,
		fit,
		lang,
		answer
	}: {
		needs: NeedId[];
		uses: number | null;
		/** Uses within 24 hours that Pro allows. */
		limit: number;
		/** The last stop of the slider. */
		most: number;
		fit: Plan | null;
		lang: Lang;
		/** The sentence in the bar. */
		answer: Snippet;
	} = $props();

	const LEVELS: { id: Plan; name: () => string }[] = [
		{ id: 'free', name: m.pricingNoPass },
		{ id: 'pro', name: m.planPro },
		{ id: 'max', name: m.planMax }
	];
	/** Where the handle rests before somebody moves it. */
	const START = 5;

	const groups = $derived([
		{ id: 'tools', title: m.navTools(), rows: TOOL_NEEDS },
		{ id: 'extras', title: m.pricingExtras(), rows: EXTRA_NEEDS },
		{ id: 'open', title: m.pricingEveryone(), rows: OPEN_NEEDS }
	]);

	const shown = $derived(uses ?? START);
	const amount = $derived(
		shown >= most ? m.pricingUsesMore({ count: most }) : shown.toLocaleString(localeState.value)
	);
	/** The level the chosen number of uses needs. */
	const usesLevel = $derived<Plan>(shown > limit ? 'max' : 'pro');

	const levelName = (level: Plan) => (level === 'max' ? m.planMax() : m.planPro());
	const place = (need: Need) => need.where ?? need.tool?.text[lang].name;
</script>

<div class="board" data-fit={fit}>
	<div class="bar">
		<div class="face">
			<div class="answer">{@render answer()}</div>
			{#each LEVELS as level (level.id)}
				<span class="name" data-level={level.id} aria-hidden="true">{level.name()}</span>
			{/each}
		</div>
	</div>

	<table class="sheet">
		<caption class="sr-only">{m.homeTaskLabel()}</caption>
		<thead class="sr-only">
			<tr>
				<th scope="col">{m.homeTaskLabel()}</th>
				{#each LEVELS as level (level.id)}
					<th scope="col" class="lv">{level.name()}</th>
				{/each}
				<th scope="col" class="from">{m.pricingLevel()}</th>
			</tr>
		</thead>
		{#each groups as group (group.id)}
			<tbody>
				<tr class="part">
					<th scope="rowgroup" colspan="5">{group.title}</th>
				</tr>
				{#each group.rows as need (need.id)}
					{const level = $derived<Plan>(NEEDS[need.id])}
					<tr class={['wish', needs.includes(need.id) && 'is-on']}>
						<th scope="row">
							<label for="need-{need.id}">
								<input
									id="need-{need.id}"
									type="checkbox"
									class="checkbox checkbox-primary"
									value={need.id}
									bind:group={needs}
								/>
								{#if need.icon}
									<span class="sign"><need.icon class="size-4.5" aria-hidden="true" /></span>
								{:else if need.tool?.image}
									<img src={need.tool.image} alt="" width="32" height="32" class="sign" />
								{/if}
								<span class="words">
									{need.label()}
									<small>{place(need)}</small>
								</span>
							</label>
						</th>
						{#each LEVELS as column (column.id)}
							<td class="lv" data-level={column.id}>
								{#if includes(column.id, level)}
									<IconCheck class="yes" aria-hidden="true" />
									<span class="sr-only">{m.pricingIncluded()}</span>
								{:else}
									<IconMinus class="no" aria-hidden="true" />
									<span class="sr-only">{m.pricingNotIncluded()}</span>
								{/if}
							</td>
						{/each}
						<td class="from">
							{#if level === 'free'}
								<IconCheck class="yes" aria-hidden="true" />
								<span class="sr-only">{m.pricingFree()}</span>
							{:else}
								<span class="pill" data-level={level}>{levelName(level)}</span>
							{/if}
						</td>
					</tr>
				{/each}

				{#if group.id === 'tools'}
					<tr class={['wish uses', uses !== null && 'is-on']}>
						<th scope="row">
							<div class="dial">
								<label for="pricing-uses">{m.pricingUses()}</label>
								<output for="pricing-uses" class={uses === null ? 'is-open' : undefined}>
									{amount}
								</output>
								<div class="track" style:--at={(shown - 1) / (most - 1)}>
									<input
										id="pricing-uses"
										type="range"
										min="1"
										max={most}
										value={shown}
										aria-valuetext={amount}
										oninput={(event) => (uses = event.currentTarget.valueAsNumber)}
										onclick={(event) => (uses = event.currentTarget.valueAsNumber)}
									/>
								</div>
								<div
									class="zones"
									aria-hidden="true"
									style:--edge={(limit - 0.5) / (most - 1)}
									data-level={usesLevel}
								>
									<span>{m.planPro()} · {m.pricingUpTo({ limit })}</span>
									<span>{m.planMax()}</span>
								</div>
							</div>
						</th>
						<td class="lv" data-level="free">
							<IconMinus class="no" aria-hidden="true" />
							<span class="sr-only">{m.pricingNotIncluded()}</span>
						</td>
						<td class={['lv', shown > limit && 'is-short']} data-level="pro">
							{m.pricingUpTo({ limit })}
						</td>
						<td class="lv" data-level="max">{m.profileUnlimited()}</td>
						<td class="from">
							<span class="pill" data-level={usesLevel}>{levelName(usesLevel)}</span>
						</td>
					</tr>
				{/if}
			</tbody>
		{/each}
	</table>
</div>

<style>
	.board {
		--column: 5.75rem;
		--slot: 0;
		--lit: 0;
		container-type: inline-size;
		border: 1px solid var(--line);
		border-radius: 1.375rem;
		background: var(--card);
	}
	.board[data-fit] {
		--lit: 1;
	}
	.board[data-fit='pro'] {
		--slot: 1;
	}
	.board[data-fit='free'] {
		--slot: 2;
	}
	.bar {
		position: sticky;
		top: var(--site-header, 4rem);
		z-index: 10;
		container-type: scroll-state;
	}
	.face {
		position: relative;
		display: flex;
		align-items: center;
		min-height: 3.75rem;
		border-bottom: 1px solid var(--line);
		border-radius: 1.3rem 1.3rem 0 0;
		overflow: clip;
		background: var(--bg-glass);
		padding: 0.4rem 0.75rem 0.4rem 1rem;
		backdrop-filter: blur(14px);
	}
	.answer {
		flex: 1;
		min-width: 0;
	}
	.name {
		display: none;
	}

	table {
		position: relative;
		overflow: clip;
		border-radius: 0 0 1.3rem 1.3rem;
		width: 100%;
		border-collapse: separate;
		border-spacing: 0;
	}
	th {
		font-weight: inherit;
		text-align: left;
	}
	.lv {
		display: none;
	}
	.from {
		width: 1%;
		padding-right: 0.75rem;
		text-align: right;
	}

	.part th {
		padding: 1.1rem 1rem 0.35rem;
		font-size: 0.75rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.wish > * {
		border-top: 1px solid var(--line);
		transition: background-color 180ms ease;
	}
	.part + .wish > * {
		border-top: 0;
	}
	.wish label[for^='need'] {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 3.5rem;
		padding: 0.45rem 0.5rem 0.45rem 1rem;
		cursor: pointer;
	}
	.is-on > * {
		background: var(--accent-soft);
	}
	/* Square corners: a round box would read as "pick one". */
	input[type='checkbox'] {
		--size: 1.375rem;
		--radius-selector: 0.4rem;
	}
	.sign {
		display: grid;
		flex: none;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 0.55rem;
	}
	span.sign {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.words {
		min-width: 0;
		overflow-wrap: anywhere;
		hyphens: auto;
		font-size: 0.9375rem;
		font-weight: 700;
		line-height: 1.3;
		color: var(--strong);
	}
	.words small {
		display: block;
		font-size: 0.8125rem;
		font-weight: 400;
		color: var(--muted);
	}
	td :global(svg) {
		display: inline-block;
		width: 1.125rem;
		height: 1.125rem;
	}
	td :global(.yes) {
		color: var(--accent);
	}
	.from :global(.yes) {
		margin-right: 0.75rem;
	}
	.lv :global(.no) {
		color: color-mix(in srgb, var(--muted) 55%, transparent);
	}
	.pill {
		display: inline-block;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.1rem 0.6rem;
		font-size: 0.8125rem;
		font-weight: 700;
		white-space: nowrap;
		color: var(--muted);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			color 180ms ease;
	}
	.pill[data-level='pro'] {
		border-color: color-mix(in srgb, var(--accent) 45%, transparent);
		color: var(--accent);
	}
	.pill[data-level='max'] {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}

	.dial {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: baseline;
		padding: 0.7rem 0.5rem 0.75rem 1rem;
	}
	.dial label {
		font-size: 0.9375rem;
		font-weight: 700;
		color: var(--strong);
	}
	output {
		font-size: 1.125rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	output.is-open {
		color: var(--muted);
	}
	.track,
	.zones {
		grid-column: 1 / -1;
	}
	.track {
		--handle: 1.625rem;
		position: relative;
	}
	.track::before {
		content: '';
		position: absolute;
		inset: calc(50% - 0.25rem) 0 auto;
		height: 0.5rem;
		border-radius: 999px;
		background: linear-gradient(
			to right,
			var(--accent) calc(var(--handle) / 2 + var(--at) * (100% - var(--handle))),
			var(--line) 0
		);
	}
	input[type='range'] {
		position: relative;
		display: block;
		width: 100%;
		height: 2.75rem;
		margin: 0;
		border-radius: 0.5rem;
		appearance: none;
		background: transparent;
		cursor: pointer;
	}
	input[type='range']:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -4px;
	}
	input[type='range']::-webkit-slider-runnable-track {
		height: 100%;
		background: transparent;
	}
	input[type='range']::-webkit-slider-thumb {
		appearance: none;
		width: 1.625rem;
		height: 1.625rem;
		margin-top: 0.5625rem;
		border: 3px solid var(--card);
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
		cursor: grab;
	}
	input[type='range']:active::-webkit-slider-thumb {
		cursor: grabbing;
	}
	input[type='range']::-moz-range-track {
		height: 100%;
		background: transparent;
	}
	input[type='range']::-moz-range-thumb {
		box-sizing: border-box;
		width: 1.625rem;
		height: 1.625rem;
		border: 3px solid var(--card);
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
		cursor: grab;
	}
	/* Two brackets below the track: how far Pro reaches, and where Max begins. */
	.zones {
		display: flex;
		gap: 0.25rem;
		padding-inline: 0.8125rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--muted);
	}
	.zones span {
		overflow: hidden;
		border-top: 3px solid var(--line);
		border-radius: 2px;
		padding-top: 0.2rem;
		text-overflow: ellipsis;
		white-space: nowrap;
		transition:
			border-color 180ms ease,
			color 180ms ease;
	}
	.zones span:first-child {
		flex: none;
		width: calc(var(--edge) * 100%);
	}
	.zones span:last-child {
		flex: 1;
	}
	.zones[data-level='pro'] span:first-child,
	.zones[data-level='max'] span:last-child {
		border-color: var(--accent);
		color: var(--accent);
	}

	@container (min-width: 36rem) {
		.name {
			display: grid;
			flex: none;
			place-items: center;
			align-self: stretch;
			width: var(--column);
			margin-block: -0.4rem;
			font-weight: 800;
			color: var(--strong);
			text-align: center;
			transition: color 200ms ease;
		}
		.face {
			padding-right: 0;
		}
		.lv {
			display: table-cell;
			width: var(--column);
			padding: 0 0.25rem;
			font-size: 0.8125rem;
			font-weight: 700;
			color: var(--ink);
			text-align: center;
			vertical-align: middle;
		}
		.lv.is-short {
			color: var(--muted);
			text-decoration: line-through;
		}
		.from {
			display: none;
		}
		.dial {
			padding-right: 1.25rem;
		}
		/* The light on the fitting column; it slides over when the answer changes. */
		.face::before,
		.sheet::before {
			content: '';
			position: absolute;
			inset: 0 0 0 auto;
			width: var(--column);
			background: color-mix(in srgb, var(--accent) 15%, transparent);
			opacity: var(--lit);
			transform: translateX(calc(var(--slot) * -100%));
			transition:
				opacity 200ms ease,
				transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
			pointer-events: none;
		}
		[data-fit='free'] .name[data-level='free'],
		[data-fit='pro'] .name[data-level='pro'],
		[data-fit='max'] .name[data-level='max'] {
			color: var(--accent);
		}
	}

	/* Below the site header the round corners would let the rows shine through. */
	@container scroll-state(stuck: top) {
		.face {
			border-radius: 0;
		}
	}

	/* A phone on its side has no height to give away. */
	@media (max-height: 30rem) {
		.bar {
			position: static;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.wish > *,
		.name,
		.pill,
		.zones span,
		.face::before,
		.sheet::before {
			transition: none;
		}
	}
</style>
