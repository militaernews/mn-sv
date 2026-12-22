<script lang="ts">
	/** A native checkbox drawn as a switch. The label belongs to whoever uses it. */
	import type { HTMLInputAttributes } from 'svelte/elements';

	let { checked = $bindable(), ...rest }: HTMLInputAttributes & { checked: boolean } = $props();
</script>

<input type="checkbox" role="switch" bind:checked {...rest} />

<style>
	input {
		position: relative;
		width: 2.9rem;
		height: 1.7rem;
		flex: none;
		cursor: pointer;
		appearance: none;
		border: 0;
		border-radius: 999px;
		background: color-mix(in srgb, var(--muted) 65%, var(--card));
		transition: background-color 180ms ease;
	}
	/* The knob, and a tap area of 44 px around the switch. */
	input::before {
		content: '';
		position: absolute;
		top: 0.2rem;
		left: 0.2rem;
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 50%;
		background: var(--card);
		transition: transform 180ms ease;
	}
	input::after {
		content: '';
		position: absolute;
		inset: -0.55rem -0.3rem;
	}
	input:checked {
		background: var(--accent);
	}
	input:checked::before {
		transform: translateX(1.2rem);
	}
	input:disabled {
		cursor: not-allowed;
		opacity: 0.5;
	}
	input:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	@media (forced-colors: active) {
		input {
			border: 1px solid;
		}
		input::before {
			background: ButtonText;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		input,
		input::before {
			transition: none;
		}
	}
</style>
