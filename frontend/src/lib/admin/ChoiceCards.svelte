<script lang="ts" generics="T extends string">
	/** Two to five choices that exclude each other, each with what it means. */
	let {
		name,
		label,
		options,
		value = $bindable(),
		row = false
	}: {
		/** Name of the form field. */
		name: string;
		label: string;
		options: readonly { value: T; label: string; text: string }[];
		value: T;
		/** Side by side where there is room. */
		row?: boolean;
	} = $props();
</script>

<div class="choices">
	<fieldset class={[row && 'is-row']}>
		<legend>{label}</legend>
		{#each options as option (option.value)}
			<label>
				<input type="radio" {name} value={option.value} bind:group={value} />
				<span><strong>{option.label}</strong> {option.text}</span>
			</label>
		{/each}
	</fieldset>
</div>

<style>
	.choices {
		container-type: inline-size;
	}
	fieldset {
		display: grid;
		gap: 0.5rem;
		min-width: 0;
	}
	/* All in one row or one below the other, never one left over. */
	@container (width >= 34rem) {
		.is-row {
			grid-auto-flow: column;
			grid-auto-columns: minmax(0, 1fr);
		}
	}
	legend {
		margin-bottom: 0.25rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--strong);
	}
	label {
		display: flex;
		align-items: flex-start;
		gap: 0.625rem;
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: var(--card-radius);
		padding: 0.65rem 0.9rem;
		font-size: 0.8125rem;
		line-height: 1.4;
		color: var(--muted);
		cursor: pointer;
		transition:
			background-color 150ms ease,
			border-color 150ms ease,
			box-shadow 150ms ease;
	}
	label:hover {
		border-color: var(--accent);
	}
	label:has(:checked) {
		border-color: var(--accent);
		background: var(--accent-soft);
		box-shadow: 0 0 0 1px var(--accent);
	}
	label:has(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}
	input {
		flex: none;
		width: 1.1rem;
		height: 1.1rem;
		margin-top: 0.1rem;
		accent-color: var(--accent);
	}
	input:focus-visible {
		outline: none;
	}
	strong {
		display: block;
		font-size: 0.875rem;
		color: var(--strong);
	}
</style>
