<script lang="ts">
	import { WATERMARK_POSITIONS, type WatermarkPosition } from '#lib/brandWatermark.js';

	let {
		value = $bindable(),
		label,
		labelFor,
		disabled = false
	}: {
		/** Chosen corners; at least one stays selected. */
		value: WatermarkPosition[];
		label: string;
		labelFor: (position: WatermarkPosition) => string;
		disabled?: boolean;
	} = $props();

	// Laid out like the corners they stand for.
	const GRID: WatermarkPosition[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

	function toggle(position: WatermarkPosition) {
		const on = value.includes(position);
		if (on && value.length === 1) return;
		const next = on ? value.filter((item) => item !== position) : [...value, position];
		value = WATERMARK_POSITIONS.filter((item) => next.includes(item));
	}
</script>

<div role="group" aria-label={label} class={['corners', disabled && 'opacity-50']}>
	{#each GRID as position (position)}
		{const on = $derived(value.includes(position))}
		<button
			type="button"
			class={['corner', on && 'corner-on']}
			data-corner={position}
			aria-pressed={on}
			title={labelFor(position)}
			{disabled}
			onclick={() => toggle(position)}
		>
			<span class="sr-only">{labelFor(position)}</span>
			<span class="dot" aria-hidden="true"></span>
		</button>
	{/each}
</div>

<style>
	.corners {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.25rem;
		width: 100%;
		max-width: 9rem;
		aspect-ratio: 16 / 10;
		margin-top: 0.25rem;
		padding: 0.25rem;
		border: 1px solid var(--line);
		border-radius: 0.6rem;
		background: var(--bg-2);
	}
	.corner {
		display: flex;
		padding: 0.35rem;
		border-radius: 0.4rem;
		cursor: pointer;
		transition: background-color 120ms ease;
	}
	.corner:nth-child(1) {
		align-items: flex-start;
		justify-content: flex-start;
	}
	.corner:nth-child(2) {
		align-items: flex-start;
		justify-content: flex-end;
	}
	.corner:nth-child(3) {
		align-items: flex-end;
		justify-content: flex-start;
	}
	.corner:nth-child(4) {
		align-items: flex-end;
		justify-content: flex-end;
	}
	.corner:hover:not(:disabled) {
		background: var(--accent-soft);
	}
	.corner:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.corner:disabled {
		cursor: not-allowed;
	}
	.dot {
		width: 1.4rem;
		height: 0.45rem;
		border-radius: 999px;
		border: 1.5px solid var(--muted);
	}
	.corner-on .dot {
		border-color: var(--accent);
		background: var(--accent);
	}
</style>
