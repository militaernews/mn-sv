<script lang="ts">
	/** Admiralty grading of one entity: source reliability A–F × credibility 1–6.
	 *  Both are the analyst's judgement: nothing is preselected, and a grade is only
	 *  recorded once both have been chosen. */
	import {
		ADMIRALTY_CREDIBILITY,
		ADMIRALTY_SOURCES,
		admiraltyCode,
		admiraltyColor
	} from '../admiralty.js';
	import { m } from '#lib/paraglide/messages.js';
	import { admiraltyCredibilityLabel, admiraltySourceLabel } from '../wording.js';
	import type { AdmiraltyCredibility, AdmiraltyGrade, AdmiraltySource } from '../types.js';

	let {
		value,
		onchange
	}: { value: AdmiraltyGrade | null; onchange: (grade: AdmiraltyGrade | null) => void } = $props();

	const uid = $props.id();
	// Half a grade stays here until the other half is chosen.
	let source = $derived<AdmiraltySource | undefined>(value?.source);
	let credibility = $derived<AdmiraltyCredibility | undefined>(value?.credibility);

	function settle() {
		if (source && credibility) onchange({ source, credibility });
	}
	function clear() {
		source = credibility = undefined;
		if (value) onchange(null);
	}
</script>

<div class="admiralty grid grid-cols-[minmax(0,1fr)] gap-[0.65rem] rounded-[0.8rem] bg-page-2 p-3">
	<div class="head flex items-center justify-between gap-2">
		<h3 class="m-0 text-[0.85rem] font-extrabold text-strong">{m.osintAdmiralty()}</h3>
		{#if value}
			<span
				class="code rounded-full bg-[var(--tone)] px-[0.6rem] py-[0.1rem] text-[0.8rem] font-extrabold text-[#04152b]"
				style:--tone={admiraltyColor(value)}>{admiraltyCode(value)}</span
			>
		{:else}
			<span class="none text-[0.8rem] text-muted">{m.osintAdmiraltyUnrated()}</span>
		{/if}
	</div>

	<fieldset class="m-0 min-w-0 border-0 p-0">
		<legend class="mb-[0.3rem] p-0 text-[0.8rem] text-muted">
			{m.osintAdmiraltySource()}{#if source}: <b class="text-strong"
					>{admiraltySourceLabel(source)}</b
				>{/if}
		</legend>
		<div class="scale grid grid-cols-6 gap-1">
			{#each ADMIRALTY_SOURCES as letter (letter)}
				<label class="group relative grid" title={admiraltySourceLabel(letter)}>
					<input
						type="radio"
						class="peer absolute inset-0 cursor-pointer opacity-0"
						name="{uid}-source"
						value={letter}
						checked={source === letter}
						aria-label={`${letter}: ${admiraltySourceLabel(letter)}`}
						onchange={() => {
							source = letter;
							settle();
						}}
					/>
					<span
						class="pointer-events-none grid min-h-9 place-items-center rounded-[0.55rem] border border-line bg-card text-[0.9rem] font-extrabold text-ink transition-[background-color,border-color] duration-150 group-hover:border-accent peer-checked:border-accent peer-checked:bg-accent peer-checked:text-accent-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent [@media(pointer:coarse)]:min-h-11"
						>{letter}</span
					>
				</label>
			{/each}
		</div>
	</fieldset>
	<fieldset class="m-0 min-w-0 border-0 p-0">
		<legend class="mb-[0.3rem] p-0 text-[0.8rem] text-muted">
			{m.osintAdmiraltyCredibility()}{#if credibility}: <b class="text-strong"
					>{admiraltyCredibilityLabel(credibility)}</b
				>{/if}
		</legend>
		<div class="scale grid grid-cols-6 gap-1">
			{#each ADMIRALTY_CREDIBILITY as level (level)}
				<label class="group relative grid" title={admiraltyCredibilityLabel(level)}>
					<input
						type="radio"
						class="peer absolute inset-0 cursor-pointer opacity-0"
						name="{uid}-credibility"
						value={level}
						checked={credibility === level}
						aria-label={`${level}: ${admiraltyCredibilityLabel(level)}`}
						onchange={() => {
							credibility = level;
							settle();
						}}
					/>
					<span
						class="pointer-events-none grid min-h-9 place-items-center rounded-[0.55rem] border border-line bg-card text-[0.9rem] font-extrabold text-ink transition-[background-color,border-color] duration-150 group-hover:border-accent peer-checked:border-accent peer-checked:bg-accent peer-checked:text-accent-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent [@media(pointer:coarse)]:min-h-11"
						>{level}</span
					>
				</label>
			{/each}
		</div>
	</fieldset>

	<p class="m-0 text-[0.8rem] leading-[1.45] text-muted">
		{#if source && !credibility}{m.osintAdmiraltyNeedCredibility()}
		{:else if credibility && !source}{m.osintAdmiraltyNeedSource()}
		{:else}{m.osintAdmiraltyHint()}{/if}
	</p>
	{#if source || credibility}
		<button
			type="button"
			class="min-h-[2.1rem] justify-self-start text-[0.8rem] font-bold text-accent"
			onclick={clear}>{m.osintAdmiraltyClear()}</button
		>
	{/if}
</div>
