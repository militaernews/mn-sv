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

<div class="groups grid gap-6">
	<fieldset class="min-w-0">
		<legend class="mb-[0.55rem] text-[0.8125rem] font-bold text-muted">{m.chFormat()}</legend>
		<div class="formats grid grid-cols-3 gap-[0.6rem]">
			{#each formats as format (format)}
				<label
					class={[
						'tile relative grid cursor-pointer content-end justify-items-center rounded-[0.85rem] border bg-card px-[0.4rem] pt-3 pb-[0.6rem] text-center transition-[border-color,box-shadow] duration-150 hover:border-accent has-[input:focus-visible]:outline-[3px] has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-accent',
						doc.format === format
							? 'is-on border-accent shadow-[0_0_0_1px_var(--accent)]'
							: 'border-line'
					]}
				>
					<input
						type="radio"
						class="pointer-events-none absolute opacity-0"
						name="chart-format"
						value={format}
						checked={doc.format === format}
						onchange={() => change({ format })}
					/>
					<span
						class={[
							'shape h-[2.4rem] max-w-[80%] rounded-[0.3rem] border-2 transition-colors duration-150',
							doc.format === format ? 'border-accent bg-accent-soft' : 'border-muted'
						]}
						style:aspect-ratio="{FORMATS[format].width} / {FORMATS[format].height}"
						aria-hidden="true"
					></span>
					<b class="mt-[0.45rem] text-sm">{FORMAT_TEXT[format].name()}</b>
					<small class="text-xs leading-[1.3] text-muted">{FORMAT_TEXT[format].use()}</small>
				</label>
			{/each}
		</div>
	</fieldset>

	<fieldset class="min-w-0">
		<legend class="mb-[0.55rem] text-[0.8125rem] font-bold text-muted">{m.chPalette()}</legend>
		<div class="palettes grid grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))] gap-[0.6rem]">
			{#each palettes as palette (palette)}
				<label
					class={[
						'tile palette relative grid cursor-pointer content-end justify-items-center rounded-[0.85rem] border bg-card px-[0.4rem] pt-3 pb-[0.6rem] text-center transition-[border-color,box-shadow] duration-150 hover:border-accent has-[input:focus-visible]:outline-[3px] has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-accent',
						doc.palette === palette
							? 'is-on border-accent shadow-[0_0_0_1px_var(--accent)]'
							: 'border-line'
					]}
				>
					<input
						type="radio"
						class="pointer-events-none absolute opacity-0"
						name="chart-palette"
						value={palette}
						checked={doc.palette === palette}
						onchange={() => change({ palette, colors: {} })}
					/>
					<span
						class="swatches flex w-full max-w-[7rem] gap-[2px] overflow-hidden rounded-[0.4rem] bg-[#06142a] p-[0.35rem]"
						aria-hidden="true"
					>
						{#each PALETTES[palette].slice(0, 5) as color (color)}
							<i class="h-[1.1rem] flex-1 rounded-[0.2rem]" style:background={color}></i>
						{/each}
					</span>
					<b class="mt-[0.45rem] text-sm">{PALETTE_TEXT[palette]()}</b>
				</label>
			{/each}
		</div>
		<p class="note mt-[0.55rem] text-[0.8125rem] leading-[1.45] text-muted">{m.chPaletteText()}</p>
	</fieldset>

	{#if colored.length}
		<div>
			<div class="split flex min-h-8 items-center justify-between gap-4">
				<h3 class="mb-[0.55rem] text-[0.8125rem] font-bold text-muted">{m.chOwnColors()}</h3>
				{#if Object.keys(doc.colors).length}
					<button
						type="button"
						class="reset inline-flex min-h-11 items-center gap-[0.35rem] text-[0.8125rem] font-bold text-accent"
						onclick={() => change({ colors: {} })}
					>
						<IconUndo class="size-3.5" aria-hidden="true" />{m.chColorsReset()}
					</button>
				{/if}
			</div>
			<ul class="own grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-x-3 gap-y-[0.35rem]">
				{#each colored as { name, color } (name)}
					<li>
						<label class="flex min-h-11 cursor-pointer items-center gap-[0.6rem] text-sm">
							<input
								type="color"
								class="h-[2.1rem] w-[2.4rem] flex-none cursor-pointer rounded-lg border border-line bg-transparent p-[2px]"
								value={color}
								aria-label={m.chColorOf({ name })}
								oninput={(event) =>
									change(
										{ colors: { ...doc.colors, [name]: event.currentTarget.value } },
										`color ${name}`
									)}
							/>
							<span class="min-w-0 truncate">{name}</span>
						</label>
					</li>
				{/each}
			</ul>
		</div>
	{/if}

	{#if layered}
		<div>
			<h3 class="mb-[0.55rem] text-[0.8125rem] font-bold text-muted">{m.chLayout()}</h3>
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

	<label class="switch flex min-h-11 cursor-pointer items-center gap-3 text-sm">
		<input
			type="checkbox"
			class="toggle toggle-sm"
			checked={doc.values}
			onchange={(event) => change({ values: event.currentTarget.checked })}
		/>
		<span>{m.chValues()}</span>
	</label>

	{#if scaled || (isTrend(doc.type) && doc.layout !== 'share')}
		<label class="field grid gap-[0.35rem] text-[0.8125rem] font-bold text-muted">
			<span>{m.chMax()}</span>
			<input
				type="text"
				inputmode="decimal"
				class="min-h-11 w-full rounded-xl border border-line bg-card px-[0.85rem] text-base font-normal text-ink placeholder:text-[color-mix(in_srgb,var(--muted)_75%,transparent)] focus:border-accent focus:outline-2 focus:outline-offset-[-1px] focus:outline-accent"
				value={doc.max || ''}
				placeholder={m.chMaxHint()}
				autocomplete="off"
				onchange={(event) =>
					change({ max: Math.max(0, parseNumber(event.currentTarget.value) ?? 0) })}
			/>
		</label>
	{/if}
</div>
