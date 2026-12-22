<script lang="ts">
	/** Fields for what somebody knows. A value typed here fills every search that asks for it. */
	import { m } from '#lib/paraglide/messages.js';
	import { factValue, type FactKind } from './facts.js';
	import { known } from './memory.svelte.js';
	import { FACT_HINT, FACT_LABEL } from './wording.js';

	let {
		kinds,
		hints = false
	}: {
		/** What to ask for, optionally with the number of searches each one serves. */
		kinds: readonly { kind: FactKind; count?: number }[];
		hints?: boolean;
	} = $props();

	const uid = $props.id();

	const MODE: Partial<Record<FactKind, 'decimal' | 'numeric' | 'email' | 'url'>> = {
		lat: 'decimal',
		lon: 'decimal',
		distance: 'numeric',
		year: 'numeric',
		id: 'numeric',
		id2: 'numeric',
		page: 'numeric',
		post: 'numeric',
		email: 'email',
		website: 'url'
	};
	/** Short values share a row. */
	const HALF: FactKind[] = ['lat', 'lon', 'from', 'to', 'first', 'last'];
</script>

<div class="facts">
	{#each kinds as { kind, count } (kind)}
		{const hint = $derived(hints ? FACT_HINT[kind]?.() : undefined)}
		{const own = $derived(known.facts[kind] ?? '')}
		<label class={[HALF.includes(kind) && 'is-half']}>
			<span class="name">
				{FACT_LABEL[kind]()}
				{#if count && count > 1}
					<span class="uses">{m.socmedUses({ count })}</span>
				{/if}
			</span>
			<input
				value={own}
				oninput={(event) => known.set(kind, event.currentTarget.value)}
				type={kind === 'from' || kind === 'to' ? 'date' : 'text'}
				inputmode={MODE[kind]}
				data-fact={kind}
				placeholder={own ? '' : factValue(known.facts, kind)}
				aria-describedby={hint ? `${uid}-${kind}` : undefined}
				autocomplete="off"
				autocapitalize="off"
				spellcheck="false"
				enterkeyhint="done"
			/>
			{#if hint}<span class="hint" id="{uid}-{kind}">{hint}</span>{/if}
		</label>
	{/each}
</div>

<style>
	.facts {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem 0.6rem;
	}
	label {
		display: grid;
		grid-column: 1 / -1;
		align-content: start;
		gap: 0.3rem;
		min-width: 0;
	}
	.is-half {
		grid-column: auto;
	}
	.name {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--strong);
	}
	.uses {
		flex: none;
		font-size: 0.72rem;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	input {
		width: 100%;
		min-width: 0;
		height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--bg-2);
		padding-inline: 0.8rem;
		/* Below 16px a phone zooms into the page when the field gets the focus. */
		font-size: 1rem;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}
	input::placeholder {
		color: var(--muted);
		opacity: 1;
	}
	input:hover {
		border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
	}
	input:focus-visible {
		border-color: var(--accent);
		outline: none;
		box-shadow: 0 0 0 4px var(--ring);
	}
	.hint {
		font-size: 0.75rem;
		color: var(--muted);
	}
	@media (prefers-reduced-motion: reduce) {
		input {
			transition: none;
		}
	}
</style>
