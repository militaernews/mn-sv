<script lang="ts">
	/** Where and when an advert appears, how often, and what that costs. */
	import { formatDate } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import Slider from '#lib/Slider.svelte';
	import { addDays, CATEGORIES, PLACEMENTS, runtime, today, type Draft } from './adForm.js';
	import Field from './Field.svelte';
	import { CATEGORY_NAMES, fieldId, PLACEMENT_NAMES } from './names.js';
	import Switch from './Switch.svelte';

	let {
		draft = $bindable(),
		problemOf,
		stars,
		activated = false
	}: {
		draft: Draft;
		problemOf: (field: string) => string;
		/** The balance, once it is known. */
		stars?: number;
		/** The advert is already a paid one, so it does not cost the activation again. */
		activated?: boolean;
	} = $props();

	const count = (value: number, unit: 'day' | 'week') =>
		new Intl.NumberFormat(localeState.value, { style: 'unit', unit, unitDisplay: 'long' }).format(
			value
		);
	const run = $derived(runtime(draft));
	const wrong = $derived(Boolean(draft.end) && !run && draft.start >= draft.end);
	const over = $derived(Boolean(draft.end) && draft.end <= today());
	const sentence = $derived.by(() => {
		if (over) return m.litfassRunsOver({ last: formatDate(addDays(draft.end, -1)) });
		if (run)
			return m.litfassRuns({
				days: count(run.days, 'day'),
				first: formatDate(run.first),
				last: formatDate(run.last)
			});
		return draft.start ? m.litfassRunsOpen({ first: formatDate(draft.start) }) : m.litfassRunsNow();
	});
	const span = (weeks: number) => addDays(draft.start || today(), weeks * 7);
</script>

<fieldset>
	<legend>{m.litfassWhere()}</legend>
	<div class="places">
		{#each PLACEMENTS as key (key)}
			{const { label, hint, icon: Icon } = $derived(PLACEMENT_NAMES[key])}
			<label class="option">
				<input type="checkbox" value={key} bind:group={draft.placements} />
				<Icon class="size-5" aria-hidden="true" />
				<span><strong>{label()}</strong><small>{hint()}</small></span>
			</label>
		{/each}
	</div>
	{#if !draft.placements.length}<p class="hint">{m.litfassWhereAny()}</p>{/if}
</fieldset>

<fieldset>
	<legend>{m.litfassTopics()}</legend>
	<div class="topics">
		{#each CATEGORIES as key (key)}
			{const { label, icon: Icon } = $derived(CATEGORY_NAMES[key])}
			<label class="topic">
				<input type="checkbox" value={key} bind:group={draft.categories} />
				<Icon class="size-4" aria-hidden="true" />{label()}
			</label>
		{/each}
	</div>
	<p class="hint">{m.litfassTopicsHint()}</p>
</fieldset>

<fieldset>
	<legend>{m.litfassHowLong()}</legend>
	<div class="days">
		<Field id={fieldId('start')} label={m.litfassFirstDay()} optional>
			{#snippet children(attributes)}
				<input {...attributes} name="start" type="date" bind:value={draft.start} />
			{/snippet}
		</Field>
		<!-- The server wants the first day without the advert, people think of the last one with it. -->
		<Field
			id={fieldId('end')}
			label={m.litfassLastDay()}
			error={wrong ? m.litfassEDateOrder() : problemOf('end')}
			optional
		>
			{#snippet children(attributes)}
				<input
					{...attributes}
					name="end"
					type="date"
					min={draft.start || undefined}
					bind:value={
						() => (draft.end ? addDays(draft.end, -1) : ''),
						(day) => (draft.end = day ? addDays(day, 1) : '')
					}
				/>
			{/snippet}
		</Field>
	</div>
	<div class="topics">
		{#each [1, 2, 4] as weeks (weeks)}
			<button
				type="button"
				class="topic"
				aria-pressed={draft.end === span(weeks)}
				onclick={() => (draft.end = span(weeks))}>{count(weeks, 'week')}</button
			>
		{/each}
		<button type="button" class="topic" aria-pressed={!draft.end} onclick={() => (draft.end = '')}
			>{m.litfassNoEnd()}</button
		>
	</div>
	{#if !wrong}<p class="hint" role="status">{sentence} {m.litfassUtc()}</p>{/if}
</fieldset>

<div class="weight">
	<label for={fieldId('weight')}>{m.litfassWeightLabel()}</label>
	{const often = $derived(
		draft.weight > 1
			? m.litfassWeightTimes({ times: String(draft.weight) })
			: m.litfassWeightNormal()
	)}
	<Slider id={fieldId('weight')} min={1} max={10} bind:value={draft.weight} valuetext={often} />
	<p class="hint">{often}</p>
</div>

<label class="option">
	<Switch bind:checked={draft.paid} />
	<span>
		<strong>{m.litfassPaidCampaign()}</strong>
		<small>
			{#if !draft.paid}
				{m.litfassFreeHint()}
			{:else if activated}
				{m.litfassPaidActive()}
			{:else}
				{m.litfassPaidHint()}
			{/if}
			{#if draft.paid && stars !== undefined}
				<b class={[!activated && stars < 10 && 'is-short']}>
					{m.litfassBalance({ stars: String(stars) })}
					{#if !activated && stars < 10}{m.litfassTooFew()}{/if}
				</b>
			{/if}
		</small>
	</span>
</label>

<style>
	fieldset {
		display: grid;
		min-width: 0;
		gap: 0.6rem;
	}
	legend,
	.weight label {
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--strong);
	}
	legend {
		margin-bottom: 0.5rem;
	}
	.places {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
		gap: 0.5rem;
	}
	.option {
		display: flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: flex-start;
		gap: 0.65rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		padding: 0.7rem 0.8rem;
		color: var(--muted);
		transition: border-color 150ms ease;
	}
	.option:hover,
	.topic:hover {
		border-color: var(--accent);
	}
	.option :global(svg) {
		flex: none;
		color: var(--accent);
	}
	.option strong {
		display: block;
		font-size: 0.9rem;
		color: var(--strong);
	}
	.option small {
		font-size: 0.78rem;
	}
	.places input {
		position: absolute;
		opacity: 0;
	}
	.option:has(:checked) {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.option:has(:focus-visible),
	.topic:has(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.topics {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.topic {
		position: relative;
		display: inline-flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 0.95rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.topic input {
		position: absolute;
		inset: 0;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.topic:has(:checked),
	.topic[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.days {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr));
		gap: 0.75rem;
	}
	.hint {
		font-size: 0.8rem;
		color: var(--muted);
	}
	b {
		font-weight: 700;
	}
	.is-short {
		color: var(--doubt);
	}
</style>
