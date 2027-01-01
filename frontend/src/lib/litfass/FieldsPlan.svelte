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

<fieldset class="grid min-w-0 gap-[0.6rem]">
	<legend class="mb-2 text-[0.85rem] font-bold text-strong">{m.litfassWhere()}</legend>
	<div
		class="places grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,11rem),1fr))]"
	>
		{#each PLACEMENTS as key (key)}
			{const { label, hint, icon: Icon } = $derived(PLACEMENT_NAMES[key])}
			<label
				class="option flex min-h-11 cursor-pointer items-start gap-[0.65rem] rounded-2xl border border-line px-[0.8rem] py-[0.7rem] text-muted transition-[border-color] duration-150 ease-[ease] hover:border-accent [&:has(:checked)]:border-accent [&:has(:checked)]:bg-accent-soft [&:has(:focus-visible)]:[outline:2px_solid_var(--accent)] [&:has(:focus-visible)]:outline-offset-2"
			>
				<input
					type="checkbox"
					value={key}
					bind:group={draft.placements}
					class="absolute opacity-0"
				/>
				<Icon class="size-5 flex-none text-accent" aria-hidden="true" />
				<span
					><strong class="block text-[0.9rem] text-strong">{label()}</strong><small
						class="text-[0.78rem]">{hint()}</small
					></span
				>
			</label>
		{/each}
	</div>
	{#if !draft.placements.length}<p class="hint text-[0.8rem] text-muted">
			{m.litfassWhereAny()}
		</p>{/if}
</fieldset>

<fieldset class="grid min-w-0 gap-[0.6rem]">
	<legend class="mb-2 text-[0.85rem] font-bold text-strong">{m.litfassTopics()}</legend>
	<div class="topics flex flex-wrap gap-2">
		{#each CATEGORIES as key (key)}
			{const { label, icon: Icon } = $derived(CATEGORY_NAMES[key])}
			<label
				class="topic relative inline-flex min-h-11 cursor-pointer items-center gap-[0.45rem] rounded-full border border-line bg-card px-[0.95rem] text-[0.85rem] font-bold text-strong transition-[border-color] duration-150 ease-[ease] hover:border-accent [&:has(:checked)]:border-accent [&:has(:checked)]:bg-accent-soft [&:has(:checked)]:text-accent [&:has(:focus-visible)]:[outline:2px_solid_var(--accent)] [&:has(:focus-visible)]:outline-offset-2"
			>
				<input
					type="checkbox"
					value={key}
					bind:group={draft.categories}
					class="absolute inset-0 m-0 cursor-pointer opacity-0"
				/>
				<Icon class="size-4" aria-hidden="true" />{label()}
			</label>
		{/each}
	</div>
	<p class="hint text-[0.8rem] text-muted">{m.litfassTopicsHint()}</p>
</fieldset>

<fieldset class="grid min-w-0 gap-[0.6rem]">
	<legend class="mb-2 text-[0.85rem] font-bold text-strong">{m.litfassHowLong()}</legend>
	<div class="days grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,10rem),1fr))]">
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
	<div class="topics flex flex-wrap gap-2">
		{#each [1, 2, 4] as weeks (weeks)}
			<button
				type="button"
				class="topic relative inline-flex min-h-11 cursor-pointer items-center gap-[0.45rem] rounded-full border border-line bg-card px-[0.95rem] text-[0.85rem] font-bold text-strong transition-[border-color] duration-150 ease-[ease] hover:border-accent aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent"
				aria-pressed={draft.end === span(weeks)}
				onclick={() => (draft.end = span(weeks))}>{count(weeks, 'week')}</button
			>
		{/each}
		<button
			type="button"
			class="topic relative inline-flex min-h-11 cursor-pointer items-center gap-[0.45rem] rounded-full border border-line bg-card px-[0.95rem] text-[0.85rem] font-bold text-strong transition-[border-color] duration-150 ease-[ease] hover:border-accent aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent"
			aria-pressed={!draft.end}
			onclick={() => (draft.end = '')}>{m.litfassNoEnd()}</button
		>
	</div>
	{#if !wrong}<p class="hint text-[0.8rem] text-muted" role="status">
			{sentence}
			{m.litfassUtc()}
		</p>{/if}
</fieldset>

<div class="weight">
	<label for={fieldId('weight')} class="text-[0.85rem] font-bold text-strong"
		>{m.litfassWeightLabel()}</label
	>
	{const often = $derived(
		draft.weight > 1
			? m.litfassWeightTimes({ times: String(draft.weight) })
			: m.litfassWeightNormal()
	)}
	<Slider id={fieldId('weight')} min={1} max={10} bind:value={draft.weight} valuetext={often} />
	<p class="hint text-[0.8rem] text-muted">{often}</p>
</div>

<label
	class="option flex min-h-11 cursor-pointer items-start gap-[0.65rem] rounded-2xl border border-line px-[0.8rem] py-[0.7rem] text-muted transition-[border-color] duration-150 ease-[ease] hover:border-accent [&:has(:checked)]:border-accent [&:has(:checked)]:bg-accent-soft [&:has(:focus-visible)]:[outline:2px_solid_var(--accent)] [&:has(:focus-visible)]:outline-offset-2"
>
	<Switch bind:checked={draft.paid} />
	<span>
		<strong class="block text-[0.9rem] text-strong">{m.litfassPaidCampaign()}</strong>
		<small class="text-[0.78rem]">
			{#if !draft.paid}
				{m.litfassFreeHint()}
			{:else if activated}
				{m.litfassPaidActive()}
			{:else}
				{m.litfassPaidHint()}
			{/if}
			{#if draft.paid && stars !== undefined}
				<b class={['font-bold', !activated && stars < 10 && 'is-short [color:var(--doubt)]']}>
					{m.litfassBalance({ stars: String(stars) })}
					{#if !activated && stars < 10}{m.litfassTooFew()}{/if}
				</b>
			{/if}
		</small>
	</span>
</label>
