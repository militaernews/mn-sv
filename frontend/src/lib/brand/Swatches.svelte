<script lang="ts">
	/** A colour: by swatch, with the picker of the system, or by its code. */
	import { m } from '#lib/paraglide/messages.js';
	import { parseColour } from './palette.js';

	let {
		value,
		label,
		onpick,
		only
	}: {
		value: string;
		/** What gets the colour. */
		label: string;
		onpick: (hex: string) => void;
		/** Other swatches than the usual ones, by their code. */
		only?: readonly string[];
	} = $props();

	const PRESETS = [
		{ name: m.brandSwatchGreen, hex: '#00ff00' },
		{ name: m.brandSwatchWhite, hex: '#ffffff' },
		{ name: m.brandSwatchIce, hex: '#9be7ff' },
		{ name: m.brandSwatchAccent, hex: '#2ec5ff' },
		{ name: m.brandSwatchNavy, hex: '#06142a' },
		{ name: m.brandSwatchInk, hex: '#0b1d33' },
		{ name: m.brandSwatchForest, hex: '#0a7f5b' },
		{ name: m.brandSwatchYellow, hex: '#facc15' },
		{ name: m.brandSwatchRed, hex: '#ff7a6b' }
	];
	const swatches = $derived(only?.map((hex) => ({ name: () => hex, hex })) ?? PRESETS);

	const id = $props.id();
	/** What is being typed, until it is a colour and the field is left. */
	let typed = $state<string | null>(null);
	let left = $state(false);
	const wrong = $derived(left && typed !== null && !parseColour(typed));

	function type(text: string) {
		typed = text;
		const hex = parseColour(text);
		if (hex) onpick(hex);
	}
	function leave() {
		left = true;
		if (typed !== null && parseColour(typed)) typed = null;
	}
	function pick(hex: string) {
		typed = null;
		onpick(hex);
	}
</script>

<div class="colour" role="group" aria-label={label}>
	<div class="swatches">
		{#each swatches as { name, hex } (hex)}
			<button
				type="button"
				style:background-color={hex}
				aria-label={name()}
				title={name()}
				aria-pressed={value.toLowerCase() === hex}
				onclick={() => pick(hex)}
			></button>
		{/each}
	</div>
	<div class="code">
		<input
			type="color"
			aria-label={m.brandCustomColour()}
			title={m.brandCustomColour()}
			defaultValue={value}
			{value}
			oninput={(event) => pick(event.currentTarget.value)}
		/>
		<input
			type="text"
			spellcheck="false"
			autocomplete="off"
			autocapitalize="off"
			aria-label="{label}: {m.brandColourCode()}"
			aria-invalid={wrong}
			aria-describedby={wrong ? `${id}-wrong` : undefined}
			value={typed ?? value}
			oninput={(event) => type(event.currentTarget.value)}
			onblur={leave}
			onfocus={() => (left = false)}
		/>
	</div>
	{#if wrong}<p id="{id}-wrong" class="wrong">{m.brandColourWrong()}</p>{/if}
</div>

<style>
	.colour {
		margin-top: 0.35rem;
	}
	.swatches {
		display: flex;
		flex-wrap: wrap;
		gap: 0.65rem;
		padding-block: 0.3rem;
	}
	.swatches button {
		position: relative;
		width: 2.1rem;
		height: 2.1rem;
		border: 1px solid color-mix(in srgb, var(--muted) 70%, transparent);
		border-radius: 50%;
		forced-color-adjust: none;
		transition: transform 150ms ease;
	}
	/* The dot stays small, the finger gets 44 px. */
	.swatches button::after {
		content: '';
		position: absolute;
		inset: -0.33rem;
	}
	.swatches button:hover {
		transform: scale(1.08);
	}
	.swatches button:active {
		transform: scale(0.94);
	}
	.swatches button[aria-pressed='true'] {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}
	.swatches button:focus-visible {
		outline: 3px solid var(--strong);
		outline-offset: 3px;
	}
	.code {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.4rem;
	}
	.code input {
		height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--bg);
	}
	.code input[type='color'] {
		width: 3.25rem;
		flex: none;
		cursor: pointer;
		padding: 0.3rem;
	}
	.code input[type='text'] {
		width: 100%;
		max-width: 11rem;
		min-width: 0;
		padding-inline: 0.8rem;
		font-family: ui-monospace, monospace;
		font-size: 1rem;
		color: var(--ink);
	}
	.code input:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.code input[aria-invalid='true'] {
		border-color: var(--color-error);
	}
	.wrong {
		margin-top: 0.35rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: color-mix(in srgb, var(--color-error) 70%, var(--ink));
	}
	@media (prefers-reduced-motion: reduce) {
		.swatches button {
			transition: none;
		}
	}
</style>
