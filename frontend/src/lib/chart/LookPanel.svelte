<script lang="ts">
	/** Picture size, colours and how the values are laid out. */
	import { m } from '#lib/paraglide/messages.js';
	import FilterChips from '#lib/FilterChips.svelte';
	import IconUndo from '~icons/lucide/rotate-ccw';
	import { PALETTES, type PaletteId } from './colour.js';
	import {
		FORMATS,
		isTrend,
		parseNumber,
		rowsOf,
		seriesOf,
		type ChartDoc,
		type Format,
		type Layout
	} from './model.js';
	import { pieColors } from './scene.js';
	import { naming } from './wording.js';

	let { doc, change }: { doc: ChartDoc; change: (patch: Partial<ChartDoc>, key?: string) => void } =
		$props();

	const FORMAT_TEXT: Record<Format, { name: () => string; use: () => string }> = {
		wide: { name: m.chFormatWide, use: m.chFormatWideFor },
		square: { name: m.chFormatSquare, use: m.chFormatSquareFor },
		tall: { name: m.chFormatTall, use: m.chFormatTallFor }
	};
	const PALETTE_TEXT: Record<PaletteId, () => string> = {
		clear: m.chPaletteClear,
		losses: m.chPaletteLosses,
		sides: m.chPaletteSides,
		steps: m.chPaletteSteps
	};
	const formats = Object.keys(FORMATS) as Format[];
	const palettes = Object.keys(PALETTES) as PaletteId[];

	const series = $derived(seriesOf(doc, naming()));
	/** What carries a colour of its own: the slices of a pie, otherwise the columns. */
	const colored = $derived.by(() => {
		if (doc.type === 'heatmap') return [];
		if (doc.type !== 'pie') return series.map(({ name, color }) => ({ name, color }));
		const rows = rowsOf(doc, series, naming()).filter((row) => row.index >= 0 && row.total > 0);
		const colors = pieColors(doc, rows);
		return rows.slice(0, 8).map((row, i) => ({ name: row.name, color: colors[i] }));
	});
	const layered = $derived(series.length > 1 && ['bar', 'column', 'area'].includes(doc.type));
	const scaled = $derived(
		doc.type !== 'pie' && !(layered && doc.layout === 'share') && doc.type !== 'heatmap'
	);
</script>

<div class="groups">
	<fieldset>
		<legend>{m.chFormat()}</legend>
		<div class="formats">
			{#each formats as format (format)}
				<label class={['tile', doc.format === format && 'is-on']}>
					<input
						type="radio"
						name="chart-format"
						value={format}
						checked={doc.format === format}
						onchange={() => change({ format })}
					/>
					<span
						class="shape"
						style:aspect-ratio="{FORMATS[format].width} / {FORMATS[format].height}"
						aria-hidden="true"
					></span>
					<b>{FORMAT_TEXT[format].name()}</b>
					<small>{FORMAT_TEXT[format].use()}</small>
				</label>
			{/each}
		</div>
	</fieldset>

	<fieldset>
		<legend>{m.chPalette()}</legend>
		<div class="palettes">
			{#each palettes as palette (palette)}
				<label class={['tile', 'palette', doc.palette === palette && 'is-on']}>
					<input
						type="radio"
						name="chart-palette"
						value={palette}
						checked={doc.palette === palette}
						onchange={() => change({ palette, colors: {} })}
					/>
					<span class="swatches" aria-hidden="true">
						{#each PALETTES[palette].slice(0, 5) as color (color)}
							<i style:background={color}></i>
						{/each}
					</span>
					<b>{PALETTE_TEXT[palette]()}</b>
				</label>
			{/each}
		</div>
		<p class="note">{m.chPaletteText()}</p>
	</fieldset>

	{#if colored.length}
		<div>
			<div class="split">
				<h3>{m.chOwnColors()}</h3>
				{#if Object.keys(doc.colors).length}
					<button type="button" class="reset" onclick={() => change({ colors: {} })}>
						<IconUndo class="size-3.5" aria-hidden="true" />{m.chColorsReset()}
					</button>
				{/if}
			</div>
			<ul class="own">
				{#each colored as { name, color } (name)}
					<li>
						<label>
							<input
								type="color"
								value={color}
								aria-label={m.chColorOf({ name })}
								oninput={(event) =>
									change(
										{ colors: { ...doc.colors, [name]: event.currentTarget.value } },
										`color ${name}`
									)}
							/>
							<span>{name}</span>
						</label>
					</li>
				{/each}
			</ul>
		</div>
	{/if}

	{#if layered}
		<div>
			<h3>{m.chLayout()}</h3>
			<FilterChips
				small
				label={m.chLayout()}
				options={[
					{ id: 'stacked', label: m.chLayoutStacked() },
					{ id: 'grouped', label: m.chLayoutGrouped() },
					{ id: 'share', label: m.chLayoutShare() }
				]}
				bind:value={() => doc.layout, (layout: Layout) => change({ layout })}
			/>
		</div>
	{/if}

	<label class="switch">
		<input
			type="checkbox"
			class="toggle toggle-sm"
			checked={doc.values}
			onchange={(event) => change({ values: event.currentTarget.checked })}
		/>
		<span>{m.chValues()}</span>
	</label>

	{#if scaled || (isTrend(doc.type) && doc.layout !== 'share')}
		<label class="field">
			<span>{m.chMax()}</span>
			<input
				type="text"
				inputmode="decimal"
				value={doc.max || ''}
				placeholder={m.chMaxHint()}
				autocomplete="off"
				onchange={(event) =>
					change({ max: Math.max(0, parseNumber(event.currentTarget.value) ?? 0) })}
			/>
		</label>
	{/if}
</div>

<style>
	.groups {
		display: grid;
		gap: 1.5rem;
	}
	fieldset {
		min-width: 0;
	}
	legend,
	h3 {
		margin-bottom: 0.55rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--muted);
	}
	.formats,
	.palettes {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.6rem;
	}
	.palettes {
		grid-template-columns: repeat(auto-fit, minmax(7.5rem, 1fr));
	}
	.tile {
		position: relative;
		display: grid;
		justify-items: center;
		align-content: end;
		cursor: pointer;
		border: 1px solid var(--line);
		border-radius: 0.85rem;
		background: var(--card);
		padding: 0.75rem 0.4rem 0.6rem;
		text-align: center;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}
	.tile:hover {
		border-color: var(--accent);
	}
	.tile:has(input:focus-visible) {
		outline: 3px solid var(--accent);
		outline-offset: 2px;
	}
	.is-on {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.tile input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}
	.shape {
		height: 2.4rem;
		max-width: 80%;
		border: 2px solid var(--muted);
		border-radius: 0.3rem;
		transition: border-color 150ms ease;
	}
	.is-on .shape {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.tile b {
		margin-top: 0.45rem;
		font-size: 0.875rem;
	}
	.tile small {
		font-size: 0.75rem;
		line-height: 1.3;
		color: var(--muted);
	}
	.swatches {
		display: flex;
		width: 100%;
		max-width: 7rem;
		gap: 2px;
		overflow: hidden;
		border-radius: 0.4rem;
		background: #06142a;
		padding: 0.35rem;
	}
	.swatches i {
		height: 1.1rem;
		flex: 1;
		border-radius: 0.2rem;
	}
	.note {
		margin-top: 0.55rem;
		font-size: 0.8125rem;
		line-height: 1.45;
		color: var(--muted);
	}
	.split {
		display: flex;
		min-height: 2rem;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	.reset {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--accent);
	}
	.own {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
		gap: 0.35rem 0.75rem;
	}
	.own label {
		display: flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.875rem;
	}
	.own span {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.own input {
		flex: none;
		width: 2.4rem;
		height: 2.1rem;
		cursor: pointer;
		border: 1px solid var(--line);
		border-radius: 0.5rem;
		background: none;
		padding: 2px;
	}
	.switch {
		display: flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		gap: 0.75rem;
		font-size: 0.875rem;
	}
	.field {
		display: grid;
		gap: 0.35rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--muted);
	}
	.field input {
		width: 100%;
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--card);
		padding: 0 0.85rem;
		font-size: 1rem;
		font-weight: 400;
		color: var(--ink);
	}
	.field input::placeholder {
		color: color-mix(in srgb, var(--muted) 75%, transparent);
	}
	.field input:focus {
		border-color: var(--accent);
		outline: 2px solid var(--accent);
		outline-offset: -1px;
	}
</style>
