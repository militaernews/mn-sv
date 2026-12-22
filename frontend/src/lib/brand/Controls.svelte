<script lang="ts">
	/** Everything that can be changed about the asset on the stage. */
	import IconChevronDown from '~icons/lucide/chevron-down';
	import IconRedo from '~icons/lucide/redo-2';
	import IconReset from '~icons/lucide/rotate-ccw';
	import IconUndo from '~icons/lucide/undo-2';
	import Slider from '#lib/Slider.svelte';
	import type { PosterWatermark } from '#lib/brandTemplate.js';
	import { m } from '#lib/paraglide/messages.js';
	import CornerPicker from './CornerPicker.svelte';
	import { FONT_IDS, isPoster, LONGEST, type FontId } from './draft.js';
	import { CORNER_NAMES, FONT_NAMES } from './names.js';
	import { GROUND_COLOURS, type Studio } from './studio.svelte.js';
	import Swatches from './Swatches.svelte';

	let { studio, ownWatermark }: { studio: Studio; ownWatermark: boolean } = $props();

	const options = $derived(studio.options);
	const poster = $derived(isPoster(studio.asset));
	const percent = (value: number) => `${Math.round(value * 100)} %`;

	const WATERMARKS = $derived<[PosterWatermark, string][]>([
		['mn', m.brandWatermarkDefault()],
		['mn-white', m.brandWatermarkWhite()],
		['mn-dark', m.brandWatermarkDark()],
		['none', m.brandWatermarkNone()],
		...(ownWatermark
			? [['custom', m.brandWatermarkCustom()] satisfies [PosterWatermark, string]]
			: [])
	]);

	function readWatermark(event: Event & { currentTarget: HTMLInputElement }) {
		const file = event.currentTarget.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => (studio.watermarkData = String(reader.result ?? ''));
		reader.readAsDataURL(file);
	}
</script>

{#snippet field(key: 'line1' | 'line2' | 'subline', name: string)}
	<label class="field">
		{name}
		<input
			type="text"
			maxlength={key === 'subline' ? LONGEST.subline : LONGEST.line}
			value={options[key]}
			oninput={(event) => studio.change({ [key]: event.currentTarget.value })}
		/>
	</label>
{/snippet}

{#snippet colour(key: 'textColor' | 'secondaryColor' | 'accent', name: string)}
	<div>
		<p class="name">{name}</p>
		<Swatches value={options[key]} label={name} onpick={(hex) => studio.change({ [key]: hex })} />
	</div>
{/snippet}

<section aria-labelledby="brand-edit">
	<div class="head">
		<div class="min-w-0">
			<h2 id="brand-edit">{m.brandEdit()}</h2>
			<p class="truncate text-sm text-[var(--muted)]" aria-live="polite">
				{studio.asset.label()}
			</p>
		</div>
		<div class="steps-back">
			<button
				type="button"
				aria-label={m.toastUndo()}
				title={m.toastUndo()}
				disabled={!studio.canUndo}
				onclick={() => studio.undo()}><IconUndo class="size-4.5" aria-hidden="true" /></button
			>
			<button
				type="button"
				aria-label={m.chRedo()}
				title={m.chRedo()}
				disabled={!studio.canRedo}
				onclick={() => studio.redo()}><IconRedo class="size-4.5" aria-hidden="true" /></button
			>
			<button
				type="button"
				aria-label={m.brandReset()}
				title={m.brandReset()}
				disabled={!studio.changed}
				onclick={() => studio.reset()}><IconReset class="size-4.5" aria-hidden="true" /></button
			>
		</div>
	</div>

	{#key studio.asset.variant}
		{#if studio.asset.text}
			<details open>
				<summary>
					{m.brandTextSection()}
					<IconChevronDown class="chevron size-4" aria-hidden="true" />
				</summary>
				<div class="inner pair">
					{@render field('line1', m.brandLine1())}
					{@render field('line2', m.brandLine2())}
					{#if poster}
						<div class="whole">{@render field('subline', m.brandSubline())}</div>
						<label class="field whole">
							{m.brandFont()}
							<select
								value={options.font}
								onchange={(event) => studio.change({ font: event.currentTarget.value as FontId })}
							>
								{#each FONT_IDS as id (id)}<option value={id}>{FONT_NAMES[id]}</option>{/each}
							</select>
						</label>
					{/if}
					{#if studio.missing.length}
						<p class="missing whole">
							{m.brandMissing({
								font: FONT_NAMES[options.font],
								letters: studio.missing.join(' ')
							})}
							{#if poster && options.font !== 'noto'}
								<button type="button" onclick={() => studio.change({ font: 'noto' })}>
									{m.brandUseNoto()}
								</button>
							{/if}
						</p>
					{/if}
				</div>
			</details>

			<details open>
				<summary>
					{m.brandColours()}
					<IconChevronDown class="chevron size-4" aria-hidden="true" />
				</summary>
				<div class="inner">
					{@render colour('textColor', poster ? m.brandTextColour() : m.brandLine1())}
					{#if poster}{@render colour('accent', m.brandAccent())}
					{:else}{@render colour('secondaryColor', m.brandLine2())}{/if}
				</div>
			</details>
		{/if}

		<details open={!studio.asset.text}>
			<summary>
				{m.brandFrame()}
				<IconChevronDown class="chevron size-4" aria-hidden="true" />
			</summary>
			<div class="inner">
				<div class="choices" role="group" aria-label={m.brandBackground()}>
					<button
						type="button"
						aria-pressed={options.background === 'transparent'}
						onclick={() => studio.change({ background: 'transparent' })}
						>{m.brandTransparent()}</button
					>
					<button
						type="button"
						aria-pressed={options.background !== 'transparent'}
						onclick={() =>
							options.background === 'transparent' &&
							studio.change({
								background: studio.asset.background ?? GROUND_COLOURS.dark
							})}>{m.brandSolid()}</button
					>
				</div>
				{#if options.background !== 'transparent'}
					<Swatches
						value={options.background}
						label={m.brandBackground()}
						onpick={(hex) => studio.change({ background: hex })}
					/>
				{/if}
				<label class="field">
					<span class="spread">{m.brandScale()} <b>{percent(options.scale)}</b></span>
					<Slider
						bind:value={
							() => Math.round(options.scale * 100),
							(value) => studio.change({ scale: value / 100 })
						}
						min={25}
						max={200}
						step={5}
						valuetext={percent(options.scale)}
					/>
				</label>
				<label class="field">
					<span class="spread">{m.brandPadding()} <b>{percent(options.padding)}</b></span>
					<Slider
						bind:value={
							() => Math.round(options.padding * 100),
							(value) => studio.change({ padding: value / 100 })
						}
						max={50}
						valuetext={percent(options.padding)}
					/>
				</label>
			</div>
		</details>

		{#if poster}
			<details>
				<summary>
					{m.brandWatermark()}
					<IconChevronDown class="chevron size-4" aria-hidden="true" />
				</summary>
				<div class="inner">
					<label class="field">
						{m.brandWatermark()}
						<select
							value={options.watermark}
							onchange={(event) =>
								studio.change({ watermark: event.currentTarget.value as PosterWatermark })}
						>
							{#each WATERMARKS as [id, name] (id)}<option value={id}>{name}</option>{/each}
						</select>
					</label>
					{#if options.watermark === 'custom'}
						<label class="field">
							{m.brandWatermarkCustom()}
							<input
								type="file"
								accept="image/png,image/jpeg,image/webp,image/svg+xml"
								onchange={readWatermark}
							/>
						</label>
					{/if}
					<div class="field">
						{m.brandCorners()}
						<CornerPicker
							bind:value={
								() => options.watermarkPositions,
								(watermarkPositions) => studio.change({ watermarkPositions })
							}
							label={m.brandCorners()}
							labelFor={(corner) => CORNER_NAMES[corner]()}
							disabled={options.watermark === 'none'}
						/>
					</div>
					<label class="field">
						<span class="spread">{m.brandOpacity()} <b>{percent(options.watermarkOpacity)}</b></span
						>
						<Slider
							bind:value={
								() => Math.round(options.watermarkOpacity * 100),
								(value) => studio.change({ watermarkOpacity: value / 100 })
							}
							min={10}
							max={100}
							step={5}
							disabled={options.watermark === 'none'}
							valuetext={percent(options.watermarkOpacity)}
						/>
					</label>
				</div>
			</details>
		{/if}
	{/key}
</section>

<style>
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}
	.steps-back {
		display: flex;
		flex: none;
		gap: 0.25rem;
	}
	.steps-back button {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		place-items: center;
		border-radius: 50%;
		color: var(--strong);
	}
	.steps-back button:hover:not(:disabled) {
		background: var(--accent-soft);
	}
	.steps-back button:disabled {
		opacity: 0.35;
	}
	details {
		border-top: 1px solid var(--line);
	}
	.head + details {
		margin-top: 0.6rem;
	}
	summary {
		display: flex;
		min-height: 3rem;
		cursor: pointer;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		border-radius: 0.5rem;
		font-size: 0.95rem;
		font-weight: 800;
		color: var(--strong);
		list-style: none;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary :global(.chevron) {
		color: var(--muted);
		transition: transform 180ms ease;
	}
	details[open] > summary :global(.chevron) {
		transform: rotate(180deg);
	}
	.inner {
		display: grid;
		gap: 1rem;
		padding-bottom: 1.1rem;
	}
	.pair {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	.whole {
		grid-column: 1 / -1;
	}
	.field,
	.name {
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--ink);
	}
	.field {
		display: block;
		min-width: 0;
	}
	.spread {
		display: flex;
		justify-content: space-between;
	}
	.spread b {
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.field input[type='text'],
	.field select {
		display: block;
		width: 100%;
		min-height: 2.75rem;
		margin-top: 0.3rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background-color: var(--bg);
		padding-inline: 0.8rem;
		font-size: 1rem;
		font-weight: 500;
		color: var(--ink);
	}
	.field input[type='file'] {
		display: block;
		width: 100%;
		min-height: 2.75rem;
		margin-top: 0.3rem;
		font-weight: 500;
	}
	.missing {
		border-radius: 0.75rem;
		background: color-mix(in srgb, var(--color-warning) 14%, transparent);
		padding: 0.6rem 0.8rem;
		font-size: 0.85rem;
		line-height: 1.5;
	}
	.missing button {
		min-height: 2.75rem;
		font-weight: 700;
		color: var(--accent);
	}
	.choices {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.choices button {
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding-inline: 1.05rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--strong);
	}
	.choices button[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	summary:focus-visible,
	.steps-back button:focus-visible,
	.choices button:focus-visible,
	.field input:focus-visible,
	.field select:focus-visible,
	.missing button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	@media (prefers-reduced-motion: reduce) {
		summary :global(.chevron) {
			transition: none;
		}
	}
</style>
