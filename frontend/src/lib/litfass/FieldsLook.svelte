<script lang="ts">
	/** Format and colours, with a check whether the advert can be read. */
	import IconCheck from '~icons/lucide/check';
	import IconTriangleAlert from '~icons/lucide/triangle-alert';
	import { asRatio } from '#lib/brand/palette.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		presetColours,
		presetOf,
		READABLE,
		readability,
		readableColours,
		STYLE_PRESETS,
		validateDraft,
		type Draft
	} from './adForm.js';
	import { fieldId, PRESET_NAMES, SHAPES } from './names.js';

	let { draft = $bindable(), problemOf }: { draft: Draft; problemOf: (field: string) => string } =
		$props();

	const COLOURS = [
		{ key: 'background', label: m.litfassBackground },
		{ key: 'color', label: m.litfassTextColor },
		{ key: 'accent', label: m.litfassAccent }
	] as const;
	const preset = $derived(presetOf(draft));
	const known = $derived.by(() => {
		const errors = validateDraft(draft);
		return !COLOURS.some(({ key }) => errors[key]);
	});
	const seen = $derived(known ? readability(draft) : null);
	const readable = $derived(!seen || Math.min(seen.text, seen.button) >= READABLE);
	const ratio = (value: number) => asRatio(value, localeState.value);

	function fix() {
		const { color, accent } = readableColours(draft);
		if (color) draft.color = color;
		if (accent) draft.accent = accent;
	}
</script>

<fieldset>
	<legend>{m.litfassVariant()}</legend>
	<div class="shapes">
		{#each SHAPES as shape (shape.id)}
			<label class="shape">
				<input type="radio" name="variant" value={shape.id} bind:group={draft.variant} />
				<span class="sketch is-{shape.id}" aria-hidden="true"><i></i><b></b></span>
				<span>
					<strong>{shape.label()}</strong>
					<small>{shape.hint()}</small>
				</span>
			</label>
		{/each}
	</div>
</fieldset>

<fieldset>
	<legend>{m.litfassPreset()}</legend>
	<div class="presets">
		{#each STYLE_PRESETS as set (set.key)}
			<button
				type="button"
				aria-pressed={preset === set.key}
				onclick={() => Object.assign(draft, presetColours(set.key))}
			>
				<span
					class="swatch"
					aria-hidden="true"
					style:background={set.background}
					style:color={set.color}>Aa<i style:background={set.accent}></i></span
				>
				{PRESET_NAMES[set.key]()}
			</button>
		{/each}
	</div>
	<details open={!preset}>
		<summary>{m.litfassOwnColours()}</summary>
		<div class="own">
			{#each COLOURS as { key, label } (key)}
				<label>
					{label()}
					<span class={['pick', problemOf(key) && 'is-wrong']}>
						<input
							id={fieldId(key)}
							name={key}
							type="color"
							defaultValue={draft[key]}
							bind:value={draft[key]}
						/>
						<code>{draft[key]}</code>
					</span>
				</label>
			{/each}
		</div>
	</details>
	{#if seen}
		<div class={['verdict', !readable && 'is-bad']} role="status">
			{#if readable}
				<IconCheck class="size-4" aria-hidden="true" />
				<p>{m.litfassReadOk({ text: ratio(seen.text), button: ratio(seen.button) })}</p>
			{:else}
				<IconTriangleAlert class="size-4" aria-hidden="true" />
				<p>
					{m.litfassReadBad({
						text: ratio(seen.text),
						button: ratio(seen.button),
						limit: ratio(READABLE)
					})}
				</p>
				<button type="button" onclick={fix}>{m.litfassReadFix()}</button>
			{/if}
		</div>
	{/if}
</fieldset>

<style>
	fieldset {
		display: grid;
		min-width: 0;
		gap: 0.75rem;
	}
	legend {
		margin-bottom: 0.5rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--strong);
	}
	.shapes {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.6rem;
	}
	.shape {
		position: relative;
		display: grid;
		cursor: pointer;
		align-content: start;
		gap: 0.6rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		padding: 0.75rem;
		transition: border-color 150ms ease;
	}
	.shape:hover {
		border-color: var(--accent);
	}
	.shape:has(:checked) {
		border-color: var(--accent);
		background: var(--accent-soft);
		box-shadow: inset 0 0 0 1px var(--accent);
	}
	.shape:has(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.shape input {
		position: absolute;
		inset: 0;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.shape strong {
		display: block;
		font-size: 0.9rem;
		color: var(--strong);
	}
	.shape small {
		font-size: 0.78rem;
		color: var(--muted);
	}
	.sketch {
		display: grid;
		height: 3rem;
		gap: 0.25rem;
		align-items: center;
	}
	.sketch i,
	.sketch b {
		border-radius: 0.3rem;
		background: color-mix(in srgb, var(--muted) 40%, transparent);
	}
	.sketch b {
		background: color-mix(in srgb, var(--muted) 18%, transparent);
	}
	.is-card {
		grid-template-columns: 1.9rem minmax(0, 3.4rem);
	}
	.is-card i,
	.is-card b {
		height: 1.9rem;
	}
	.is-banner {
		grid-template-columns: 0.9rem minmax(0, 5.4rem);
	}
	.is-banner i,
	.is-banner b {
		height: 0.9rem;
	}
	.is-poster {
		grid-template-columns: 3.4rem;
		align-content: center;
	}
	.is-poster i {
		height: 1.7rem;
	}
	.is-poster b {
		height: 0.8rem;
	}
	@media (max-width: 34rem) {
		.shapes {
			gap: 0.4rem;
		}
		.shape {
			padding: 0.6rem;
		}
		.shape small {
			display: none;
		}
	}
	.presets {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(6.25rem, 1fr));
		gap: 0.5rem;
	}
	.presets button {
		display: grid;
		gap: 0.35rem;
		border-radius: 0.9rem;
		padding: 0.3rem 0.3rem 0.45rem;
		font-size: 0.78rem;
		font-weight: 700;
		color: var(--muted);
		transition: color 150ms ease;
	}
	.presets button:hover {
		color: var(--strong);
	}
	.presets button[aria-pressed='true'] {
		background: var(--accent-soft);
		color: var(--strong);
		box-shadow: inset 0 0 0 2px var(--accent);
	}
	.swatch {
		display: flex;
		height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		border-radius: 0.65rem;
		font-size: 1rem;
		font-weight: 800;
		forced-color-adjust: none;
	}
	.swatch i {
		width: 1.4rem;
		height: 0.75rem;
		border-radius: 999px;
	}
	details {
		border-top: 1px solid var(--line);
	}
	summary {
		display: flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--accent);
	}
	.own {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
		gap: 0.75rem;
	}
	.own label {
		display: grid;
		gap: 0.35rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--muted);
	}
	.pick {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.6rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--bg-2);
		padding: 0.3rem 0.6rem 0.3rem 0.3rem;
	}
	.pick:focus-within {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.pick.is-wrong {
		border-color: var(--color-error);
	}
	.pick input {
		width: 2.75rem;
		height: 2.15rem;
		flex: none;
		cursor: pointer;
		border-radius: 0.5rem;
		outline: none;
	}
	.pick code {
		font-size: 0.82rem;
		color: var(--ink);
	}
	.verdict {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.82rem;
		color: var(--muted);
	}
	.verdict > :global(svg) {
		flex: none;
		color: var(--good);
	}
	.verdict p {
		flex: 1 1 14rem;
	}
	.is-bad {
		border: 1px solid color-mix(in srgb, var(--color-warning) 55%, transparent);
		border-radius: 0.9rem;
		padding: 0.6rem 0.75rem;
		color: var(--ink);
	}
	.is-bad > :global(svg) {
		color: var(--doubt);
	}
	.verdict button {
		min-height: 2.75rem;
		border-radius: 999px;
		background: var(--accent);
		padding: 0 1rem;
		font-weight: 700;
		color: var(--accent-ink);
	}
</style>
