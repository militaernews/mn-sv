<script lang="ts">
	/** A native range input in the colours of the site. */
	let {
		value = $bindable(),
		min = 0,
		max,
		step = 1,
		id,
		label,
		valuetext,
		disabled = false,
		oninput
	}: {
		value: number;
		min?: number;
		max: number;
		step?: number;
		id?: string;
		/** Its name, unless a `<label>` points to it. */
		label?: string;
		/** The value in words, for screen readers. */
		valuetext: string;
		disabled?: boolean;
		oninput?: () => void;
	} = $props();

	const rangeClass =
		'm-0 block h-11 w-full cursor-pointer touch-pan-y appearance-none rounded-[0.5rem] bg-transparent disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [--groove:color-mix(in_srgb,var(--muted)_62%,var(--card))] [&::-webkit-slider-runnable-track]:h-[0.4rem] [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:[background:linear-gradient(to_right,var(--accent)_var(--done),var(--groove)_var(--done))] [&::-webkit-slider-thumb]:mt-[-0.6rem] [&::-webkit-slider-thumb]:size-[1.6rem] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-card [&::-webkit-slider-thumb]:bg-accent [&::-webkit-slider-thumb]:shadow-[0_0_0_1px_var(--accent)] [&::-webkit-slider-thumb]:[transition:transform_150ms_ease] [&:active::-webkit-slider-thumb]:[transform:scale(1.12)] [&::-moz-range-track]:h-[0.4rem] [&::-moz-range-track]:rounded-full [&::-moz-range-track]:[background:var(--groove)] [&::-moz-range-progress]:h-[0.4rem] [&::-moz-range-progress]:rounded-full [&::-moz-range-progress]:bg-accent [&::-moz-range-thumb]:size-[1.25rem] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-card [&::-moz-range-thumb]:bg-accent [&::-moz-range-thumb]:shadow-[0_0_0_1px_var(--accent)] motion-reduce:[&::-webkit-slider-thumb]:[transition:none]';
</script>

<input
	{id}
	type="range"
	{min}
	{max}
	{step}
	{disabled}
	bind:value
	{oninput}
	aria-label={label}
	aria-valuetext={valuetext}
	class={rangeClass}
	style:--done="{((value - min) / (max - min)) * 100}%"
/>
