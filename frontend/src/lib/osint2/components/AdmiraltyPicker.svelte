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

<div class="admiralty">
	<div class="head">
		<h3>{m.osintAdmiralty()}</h3>
		{#if value}
			<span class="code" style:--tone={admiraltyColor(value)}>{admiraltyCode(value)}</span>
		{:else}
			<span class="none">{m.osintAdmiraltyUnrated()}</span>
		{/if}
	</div>

	<fieldset>
		<legend>
			{m.osintAdmiraltySource()}{#if source}: <b>{admiraltySourceLabel(source)}</b>{/if}
		</legend>
		<div class="scale">
			{#each ADMIRALTY_SOURCES as letter (letter)}
				<label title={admiraltySourceLabel(letter)}>
					<input
						type="radio"
						name="{uid}-source"
						value={letter}
						checked={source === letter}
						aria-label={`${letter}: ${admiraltySourceLabel(letter)}`}
						onchange={() => {
							source = letter;
							settle();
						}}
					/>
					<span>{letter}</span>
				</label>
			{/each}
		</div>
	</fieldset>
	<fieldset>
		<legend>
			{m.osintAdmiraltyCredibility()}{#if credibility}: <b
					>{admiraltyCredibilityLabel(credibility)}</b
				>{/if}
		</legend>
		<div class="scale">
			{#each ADMIRALTY_CREDIBILITY as level (level)}
				<label title={admiraltyCredibilityLabel(level)}>
					<input
						type="radio"
						name="{uid}-credibility"
						value={level}
						checked={credibility === level}
						aria-label={`${level}: ${admiraltyCredibilityLabel(level)}`}
						onchange={() => {
							credibility = level;
							settle();
						}}
					/>
					<span>{level}</span>
				</label>
			{/each}
		</div>
	</fieldset>

	<p>
		{#if source && !credibility}{m.osintAdmiraltyNeedCredibility()}
		{:else if credibility && !source}{m.osintAdmiraltyNeedSource()}
		{:else}{m.osintAdmiraltyHint()}{/if}
	</p>
	{#if source || credibility}
		<button type="button" onclick={clear}>{m.osintAdmiraltyClear()}</button>
	{/if}
</div>

<style>
	.admiralty {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.65rem;
		border-radius: 0.8rem;
		background: var(--bg-2);
		padding: 0.75rem;
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	h3 {
		margin: 0;
		color: var(--strong);
		font-size: 0.85rem;
		font-weight: 800;
	}
	.code {
		border-radius: 999px;
		background: var(--tone);
		padding: 0.1rem 0.6rem;
		color: #04152b;
		font-size: 0.8rem;
		font-weight: 800;
	}
	.none,
	p {
		color: var(--muted);
		font-size: 0.8rem;
	}
	p {
		margin: 0;
		line-height: 1.45;
	}
	fieldset {
		min-width: 0;
		margin: 0;
		border: 0;
		padding: 0;
	}
	legend {
		margin-bottom: 0.3rem;
		padding: 0;
		color: var(--muted);
		font-size: 0.8rem;
	}
	legend b {
		color: var(--strong);
	}
	.scale {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 0.25rem;
	}
	label {
		position: relative;
		display: grid;
	}
	input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}
	label span {
		display: grid;
		place-items: center;
		min-height: 2.25rem;
		border: 1px solid var(--line);
		border-radius: 0.55rem;
		background: var(--card);
		color: var(--ink);
		font-size: 0.9rem;
		font-weight: 800;
		pointer-events: none;
		transition:
			background-color 150ms,
			border-color 150ms;
	}
	label:hover span {
		border-color: var(--accent);
	}
	input:checked + span {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	input:focus-visible + span {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	button {
		justify-self: start;
		min-height: 2.1rem;
		color: var(--accent);
		font-size: 0.8rem;
		font-weight: 700;
	}
	@media (pointer: coarse) {
		label span {
			min-height: 2.75rem;
		}
	}
</style>
