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

<fieldset class="grid min-w-0 gap-3">
	<legend class="mb-2 text-[0.85rem] font-bold text-strong">{m.litfassVariant()}</legend>
	<div class="shapes grid grid-cols-3 gap-[0.6rem] max-[34rem]:gap-[0.4rem]">
		{#each SHAPES as shape (shape.id)}
			<label
				class="shape relative grid cursor-pointer content-start gap-[0.6rem] rounded-2xl border border-line p-3 transition-[border-color] duration-[150ms] ease-[ease] hover:border-accent [&:has(:checked)]:border-accent [&:has(:checked)]:bg-accent-soft [&:has(:checked)]:[box-shadow:inset_0_0_0_1px_var(--accent)] [&:has(:focus-visible)]:[outline:2px_solid_var(--accent)] [&:has(:focus-visible)]:outline-offset-2 max-[34rem]:p-[0.6rem]"
			>
				<input
					type="radio"
					name="variant"
					value={shape.id}
					bind:group={draft.variant}
					class="absolute inset-0 m-0 cursor-pointer opacity-0"
				/>
				<span
					class={[
						'sketch grid h-12 items-center gap-1',
						shape.id === 'card' && 'is-card grid-cols-[1.9rem_minmax(0,3.4rem)]',
						shape.id === 'banner' && 'is-banner grid-cols-[0.9rem_minmax(0,5.4rem)]',
						shape.id === 'poster' && 'is-poster grid-cols-[3.4rem] content-center'
					]}
					aria-hidden="true"
					><i
						class={[
							'rounded-[0.3rem] [background:color-mix(in_srgb,var(--muted)_40%,transparent)]',
							shape.id === 'card' && 'h-[1.9rem]',
							shape.id === 'banner' && 'h-[0.9rem]',
							shape.id === 'poster' && 'h-[1.7rem]'
						]}
					></i><b
						class={[
							'rounded-[0.3rem] [background:color-mix(in_srgb,var(--muted)_18%,transparent)]',
							shape.id === 'card' && 'h-[1.9rem]',
							shape.id === 'banner' && 'h-[0.9rem]',
							shape.id === 'poster' && 'h-[0.8rem]'
						]}
					></b></span
				>
				<span>
					<strong class="block text-[0.9rem] text-strong">{shape.label()}</strong>
					<small class="text-[0.78rem] text-muted max-[34rem]:hidden">{shape.hint()}</small>
				</span>
			</label>
		{/each}
	</div>
</fieldset>

<fieldset class="grid min-w-0 gap-3">
	<legend class="mb-2 text-[0.85rem] font-bold text-strong">{m.litfassPreset()}</legend>
	<div class="presets grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(6.25rem,1fr))]">
		{#each STYLE_PRESETS as set (set.key)}
			<button
				type="button"
				class="grid gap-[0.35rem] rounded-[0.9rem] px-[0.3rem] pb-[0.45rem] pt-[0.3rem] text-[0.78rem] font-bold text-muted transition-[color] duration-[150ms] ease-[ease] hover:text-strong aria-pressed:bg-accent-soft aria-pressed:text-strong aria-pressed:[box-shadow:inset_0_0_0_2px_var(--accent)]"
				aria-pressed={preset === set.key}
				onclick={() => Object.assign(draft, presetColours(set.key))}
			>
				<span
					class="swatch flex h-11 items-center justify-center gap-2 rounded-[0.65rem] text-base font-extrabold [forced-color-adjust:none]"
					aria-hidden="true"
					style:background={set.background}
					style:color={set.color}
					>Aa<i class="h-3 w-[1.4rem] rounded-full" style:background={set.accent}></i></span
				>
				{PRESET_NAMES[set.key]()}
			</button>
		{/each}
	</div>
	<details open={!preset} class="border-t border-line">
		<summary class="flex min-h-11 cursor-pointer items-center text-[0.85rem] font-bold text-accent"
			>{m.litfassOwnColours()}</summary
		>
		<div
			class="own grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,8.5rem),1fr))]"
		>
			{#each COLOURS as { key, label } (key)}
				<label class="grid gap-[0.35rem] text-[0.8rem] font-semibold text-muted">
					{label()}
					<span
						class={[
							'pick flex min-h-11 items-center gap-[0.6rem] rounded-xl border bg-page-2 pt-[0.3rem] pr-[0.6rem] pb-[0.3rem] pl-[0.3rem] focus-within:[outline:2px_solid_var(--accent)] focus-within:outline-offset-1',
							problemOf(key) ? 'is-wrong [border-color:var(--color-error)]' : 'border-line'
						]}
					>
						<input
							id={fieldId(key)}
							name={key}
							type="color"
							defaultValue={draft[key]}
							bind:value={draft[key]}
							class="h-[2.15rem] w-11 flex-none cursor-pointer rounded-lg outline-none"
						/>
						<code class="text-[0.82rem] text-ink">{draft[key]}</code>
					</span>
				</label>
			{/each}
		</div>
	</details>
	{#if seen}
		<div
			class={[
				'verdict flex flex-wrap items-center gap-2 text-[0.82rem]',
				readable
					? 'text-muted'
					: 'is-bad rounded-[0.9rem] border border-solid [border-color:color-mix(in_srgb,var(--color-warning)_55%,transparent)] px-3 py-[0.6rem] text-ink'
			]}
			role="status"
		>
			{#if readable}
				<IconCheck class="size-4 flex-none [color:var(--good)]" aria-hidden="true" />
				<p class="flex-[1_1_14rem]">
					{m.litfassReadOk({ text: ratio(seen.text), button: ratio(seen.button) })}
				</p>
			{:else}
				<IconTriangleAlert class="size-4 flex-none [color:var(--doubt)]" aria-hidden="true" />
				<p class="flex-[1_1_14rem]">
					{m.litfassReadBad({
						text: ratio(seen.text),
						button: ratio(seen.button),
						limit: ratio(READABLE)
					})}
				</p>
				<button
					type="button"
					class="min-h-11 rounded-full bg-accent px-4 font-bold text-accent-ink"
					onclick={fix}>{m.litfassReadFix()}</button
				>
			{/if}
		</div>
	{/if}
</fieldset>
