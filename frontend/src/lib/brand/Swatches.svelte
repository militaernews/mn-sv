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

<div class="mt-[0.35rem]" role="group" aria-label={label}>
	<div class="flex flex-wrap gap-[0.65rem] py-[0.3rem]">
		{#each swatches as { name, hex } (hex)}
			<button
				type="button"
				class="relative size-[2.1rem] rounded-full border border-[color-mix(in_srgb,var(--muted)_70%,transparent)] transition-transform duration-150 ease-[ease] [forced-color-adjust:none] after:absolute after:inset-[-0.33rem] after:content-[''] hover:scale-[1.08] active:scale-[0.94] aria-pressed:outline-2 aria-pressed:outline-solid aria-pressed:outline-offset-3 aria-pressed:outline-accent focus-visible:outline-[3px] focus-visible:outline-solid focus-visible:outline-offset-3 focus-visible:outline-strong motion-reduce:transition-none"
				style:background-color={hex}
				aria-label={name()}
				title={name()}
				aria-pressed={value.toLowerCase() === hex}
				onclick={() => pick(hex)}
			></button>
		{/each}
	</div>
	<div class="mt-[0.4rem] flex items-center gap-2">
		<input
			type="color"
			class="h-11 w-[3.25rem] flex-none cursor-pointer rounded-xl border border-line bg-page p-[0.3rem] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent"
			aria-label={m.brandCustomColour()}
			title={m.brandCustomColour()}
			defaultValue={value}
			{value}
			oninput={(event) => pick(event.currentTarget.value)}
		/>
		<input
			type="text"
			class="h-11 w-full max-w-[11rem] min-w-0 rounded-xl border border-line bg-page px-[0.8rem] font-mono text-base text-ink aria-[invalid=true]:border-error focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent"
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
	{#if wrong}<p
			id="{id}-wrong"
			class="mt-[0.35rem] text-[0.8rem] font-semibold text-[color-mix(in_srgb,var(--color-error)_70%,var(--ink))]"
		>
			{m.brandColourWrong()}
		</p>{/if}
</div>
