<script lang="ts">
	/** One choice out of a few, all in sight: native radio buttons that look like chips. */
	import type { NavIcon } from '#lib/sitePages.js';

	interface Props {
		/** The field of the form. */
		name: string;
		legend: string;
		options: { value: string; label: string; icon?: NavIcon }[];
		value: string;
		hint?: string;
	}
	let { name, legend, options, value = $bindable(''), hint }: Props = $props();
	const uid = $props.id();
</script>

<fieldset aria-describedby={hint ? `${uid}-hint` : undefined}>
	<legend>{legend}</legend>
	<div>
		{#each options as option (option.value)}
			<label>
				<input type="radio" {name} value={option.value} bind:group={value} />
				{#if option.icon}<option.icon class="size-4" aria-hidden="true" />{/if}
				{option.label}
			</label>
		{/each}
	</div>
	{#if hint}<p id="{uid}-hint">{hint}</p>{/if}
</fieldset>

<style>
	fieldset {
		min-width: 0;
	}
	legend {
		margin-bottom: 0.35rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink);
	}
	div {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	label {
		position: relative;
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 0.9rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink);
		cursor: pointer;
		transition:
			background-color 150ms ease,
			border-color 150ms ease,
			color 150ms ease;
	}
	label:hover {
		border-color: var(--accent);
	}
	/* The button itself covers the chip, so every tap and the focus are its own. */
	input {
		position: absolute;
		inset: 0;
		margin: 0;
		appearance: none;
		border-radius: inherit;
		cursor: inherit;
	}
	label:has(:checked) {
		border-color: transparent;
		background: var(--accent);
		color: var(--accent-ink);
	}
	label:has(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	input:focus-visible {
		outline: none;
	}
	p {
		margin-top: 0.4rem;
		font-size: 0.8rem;
		line-height: 1.4;
		color: var(--muted);
	}
	@media (forced-colors: active) {
		label:has(:checked) {
			outline: 2px solid Highlight;
		}
	}
</style>
