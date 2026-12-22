<script lang="ts">
	/** Admiralty grading of one entity: source reliability A–F × credibility 1–6.
	 *  Both axes are the analyst's judgement, so nothing is preselected. */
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
		onchange,
		compact = false
	}: {
		value: AdmiraltyGrade | null;
		onchange: (grade: AdmiraltyGrade | null) => void;
		compact?: boolean;
	} = $props();

	const source = $derived(value?.source ?? '');
	const credibility = $derived(value?.credibility ?? '');

	function setSource(event: Event) {
		const next = (event.currentTarget as HTMLSelectElement).value as AdmiraltySource | '';
		if (!next) onchange(null);
		else onchange({ source: next, credibility: (value?.credibility ?? 3) as AdmiraltyCredibility });
	}

	function setCredibility(event: Event) {
		const next = (event.currentTarget as HTMLSelectElement).value;
		if (!next) onchange(null);
		else
			onchange({
				source: (value?.source ?? 'C') as AdmiraltySource,
				credibility: Number(next) as AdmiraltyCredibility
			});
	}
</script>

<div class={['admiralty', compact && 'compact']}>
	<div class="head">
		<span class="title">{m.osintAdmiralty()}</span>
		{#if value}
			<span class="code" style:--tone={admiraltyColor(value)}>{admiraltyCode(value)}</span>
		{:else}
			<span class="code unrated">{m.osintAdmiraltyUnrated()}</span>
		{/if}
	</div>
	<div class="fields">
		<label>
			<span>{m.osintAdmiraltySource()}</span>
			<select value={source} onchange={setSource} aria-label={m.osintAdmiraltySource()}>
				<option value="">–</option>
				{#each ADMIRALTY_SOURCES as letter}
					<option value={letter}>{letter} · {admiraltySourceLabel(letter)}</option>
				{/each}
			</select>
		</label>
		<label>
			<span>{m.osintAdmiraltyCredibility()}</span>
			<select
				value={String(credibility)}
				onchange={setCredibility}
				aria-label={m.osintAdmiraltyCredibility()}
			>
				<option value="">–</option>
				{#each ADMIRALTY_CREDIBILITY as level}
					<option value={level}>{level} · {admiraltyCredibilityLabel(level)}</option>
				{/each}
			</select>
		</label>
		{#if value}
			<button type="button" class="clear" onclick={() => onchange(null)}
				>{m.osintAdmiraltyClear()}</button
			>
		{/if}
	</div>
	{#if !compact}
		<p class="hint">{m.osintAdmiraltyHint()}</p>
	{/if}
</div>

<style>
	.admiralty {
		grid-template-columns: minmax(0, 1fr);
		display: grid;
		gap: 0.6rem;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		background: var(--bg-2);
		padding: 0.7rem 0.8rem;
	}
	.admiralty.compact {
		border: 0;
		background: none;
		padding: 0;
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.title {
		color: var(--muted);
		font-size: 0.65rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}
	.code {
		border-radius: 999px;
		padding: 0.1rem 0.55rem;
		font-size: 0.72rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--accent-ink);
		background: var(--tone, var(--muted));
	}
	.code.unrated {
		background: var(--bg);
		color: var(--muted);
		border: 1px solid var(--line);
	}
	.fields {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 0.5rem;
	}
	label {
		display: grid;
		gap: 0.2rem;
		min-width: 0;
		font-size: 0.68rem;
		font-weight: 700;
		color: var(--muted);
	}
	select {
		min-height: 2.1rem;
		max-width: 14rem;
		border: 1px solid var(--line);
		border-radius: 0.55rem;
		background: var(--bg);
		color: var(--ink);
		padding: 0 0.45rem;
		font-size: 0.78rem;
	}
	select:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.clear {
		min-height: 2.1rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 0.7rem;
		font-size: 0.72rem;
		font-weight: 700;
		color: var(--muted);
	}
	.clear:hover {
		color: var(--accent);
		border-color: var(--accent);
	}
	.hint {
		margin: 0;
		color: var(--muted);
		font-size: 0.72rem;
	}
</style>
