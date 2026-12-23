<script lang="ts">
	/** A number of days: the usual ones as buttons, any other in the field, and the day it ends. */
	import { formatDate } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import { daysText } from './labels.js';

	let {
		value = $bindable(),
		name = 'days',
		label,
		presets,
		max = 90,
		from
	}: {
		value: number | null | undefined;
		name?: string;
		label: string;
		presets: readonly number[];
		max?: number;
		/** Counts from this moment; without it no date is shown. */
		from?: number;
	} = $props();

	const until = $derived(
		from && value && value > 0 && value <= max ? from + value * 86_400_000 : null
	);
</script>

<div>
	<label class="admin-field">
		<span>{label}</span>
		<input {name} class="admin-input" type="number" inputmode="numeric" min="1" {max} bind:value />
	</label>
	<div class="presets" role="group" aria-label={label}>
		{#each presets as days (days)}
			<button type="button" aria-pressed={value === days} onclick={() => (value = days)}>
				{daysText(days)}
			</button>
		{/each}
		{#if until}<span>{m.adminDaysUntil({ date: formatDate(until) })}</span>{/if}
	</div>
</div>

<style>
	.presets {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.375rem;
		margin-top: 0.5rem;
		font-size: 0.75rem;
		color: var(--muted);
	}
	button {
		position: relative;
		min-height: 2rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.1rem 0.7rem;
		font-weight: 700;
		transition:
			border-color 150ms ease,
			color 150ms ease,
			transform 150ms ease;
	}
	/* 44 px for a finger. */
	button::after {
		content: '';
		position: absolute;
		inset: -0.375rem -0.1rem;
	}
	button:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	button:active {
		transform: scale(0.96);
	}
	button[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
</style>
