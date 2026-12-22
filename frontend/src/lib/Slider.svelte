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
	style:--done="{((value - min) / (max - min)) * 100}%"
/>

<style>
	input {
		--groove: color-mix(in srgb, var(--muted) 62%, var(--card));
		display: block;
		width: 100%;
		height: 2.75rem;
		margin: 0;
		border-radius: 0.5rem;
		appearance: none;
		background: transparent;
		cursor: pointer;
		/* A finger that scrolls the page must not move the value. */
		touch-action: pan-y;
	}
	input:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	input::-webkit-slider-runnable-track {
		height: 0.4rem;
		border-radius: 999px;
		background: linear-gradient(to right, var(--accent) var(--done), var(--groove) var(--done));
	}
	input::-webkit-slider-thumb {
		width: 1.6rem;
		height: 1.6rem;
		margin-top: -0.6rem;
		border: 3px solid var(--card);
		border-radius: 50%;
		appearance: none;
		background: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
		transition: transform 150ms ease;
	}
	input:active::-webkit-slider-thumb {
		transform: scale(1.12);
	}
	input::-moz-range-track {
		height: 0.4rem;
		border-radius: 999px;
		background: var(--groove);
	}
	input::-moz-range-progress {
		height: 0.4rem;
		border-radius: 999px;
		background: var(--accent);
	}
	input::-moz-range-thumb {
		width: 1.25rem;
		height: 1.25rem;
		border: 3px solid var(--card);
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	input:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		input::-webkit-slider-thumb {
			transition: none;
		}
	}
</style>
