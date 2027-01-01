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

<div
	role="group"
	aria-label={label}
	class={[
		'grid aspect-[16/10] w-full max-w-[9rem] grid-cols-2 gap-1 mt-1 rounded-[0.6rem] border border-line bg-page-2 p-1',
		disabled && 'opacity-50'
	]}
>
	{#each GRID as position, index (position)}
		{const on = $derived(value.includes(position))}
		<button
			type="button"
			class={[
				'flex cursor-pointer rounded-[0.4rem] p-[0.35rem] transition-colors duration-[120ms] ease-[ease] enabled:hover:bg-accent-soft disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent',
				index < 2 ? 'items-start' : 'items-end',
				index % 2 === 0 ? 'justify-start' : 'justify-end'
			]}
			data-corner={position}
			aria-pressed={on}
			title={labelFor(position)}
			{disabled}
			onclick={() => toggle(position)}
		>
			<span class="sr-only">{labelFor(position)}</span>
			<span
				class={[
					'h-[0.45rem] w-[1.4rem] rounded-full border-[1.5px]',
					on ? 'border-accent bg-accent' : 'border-muted'
				]}
				aria-hidden="true"
			></span>
		</button>
	{/each}
</div>
