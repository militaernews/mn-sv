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
	<label class="block min-w-0 text-[0.85rem] font-bold text-ink">
		{name}
		<input
			type="text"
			class="mt-[0.3rem] block min-h-11 w-full rounded-xl border border-line bg-page px-[0.8rem] text-base font-medium text-ink focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent"
			maxlength={key === 'subline' ? LONGEST.subline : LONGEST.line}
			value={options[key]}
			oninput={(event) => studio.change({ [key]: event.currentTarget.value })}
		/>
	</label>
{/snippet}

{#snippet colour(key: 'textColor' | 'secondaryColor' | 'accent', name: string)}
	<div>
		<p class="text-[0.85rem] font-bold text-ink">{name}</p>
		<Swatches value={options[key]} label={name} onpick={(hex) => studio.change({ [key]: hex })} />
	</div>
{/snippet}

<section aria-labelledby="brand-edit">
	<div class="flex items-center justify-between gap-3">
		<div class="min-w-0">
			<h2 id="brand-edit">{m.brandEdit()}</h2>
			<p class="truncate text-sm text-muted" aria-live="polite">
				{studio.asset.label()}
			</p>
		</div>
		<div class="flex flex-none gap-1">
			<button
				type="button"
				class="grid size-11 place-items-center rounded-full text-strong enabled:hover:bg-accent-soft disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent"
				aria-label={m.toastUndo()}
				title={m.toastUndo()}
				disabled={!studio.canUndo}
				onclick={() => studio.undo()}><IconUndo class="size-4.5" aria-hidden="true" /></button
			>
			<button
				type="button"
				class="grid size-11 place-items-center rounded-full text-strong enabled:hover:bg-accent-soft disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent"
				aria-label={m.chRedo()}
				title={m.chRedo()}
				disabled={!studio.canRedo}
				onclick={() => studio.redo()}><IconRedo class="size-4.5" aria-hidden="true" /></button
			>
			<button
				type="button"
				class="grid size-11 place-items-center rounded-full text-strong enabled:hover:bg-accent-soft disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent"
				aria-label={m.brandReset()}
				title={m.brandReset()}
				disabled={!studio.changed}
				onclick={() => studio.reset()}><IconReset class="size-4.5" aria-hidden="true" /></button
			>
		</div>
	</div>

	{#key studio.asset.variant}
		{#if studio.asset.text}
			<details open class="group mt-[0.6rem] border-t border-line">
				<summary
					class="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-[0.95rem] font-extrabold text-strong focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent [&::-webkit-details-marker]:hidden"
				>
					{m.brandTextSection()}
					<IconChevronDown
						class="size-4 text-muted transition-transform duration-[180ms] ease-[ease] group-open:rotate-180 motion-reduce:transition-none"
						aria-hidden="true"
					/>
				</summary>
				<div class="grid grid-cols-2 gap-4 pb-[1.1rem]">
					{@render field('line1', m.brandLine1())}
					{@render field('line2', m.brandLine2())}
					{#if poster}
						<div class="col-span-full">{@render field('subline', m.brandSubline())}</div>
						<label class="col-span-full block min-w-0 text-[0.85rem] font-bold text-ink">
							{m.brandFont()}
							<select
								class="mt-[0.3rem] block min-h-11 w-full rounded-xl border border-line bg-page px-[0.8rem] text-base font-medium text-ink focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent"
								value={options.font}
								onchange={(event) => studio.change({ font: event.currentTarget.value as FontId })}
							>
								{#each FONT_IDS as id (id)}<option value={id}>{FONT_NAMES[id]}</option>{/each}
							</select>
						</label>
					{/if}
					{#if studio.missing.length}
						<p
							class="col-span-full rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_14%,transparent)] px-[0.8rem] py-[0.6rem] text-[0.85rem] leading-normal"
						>
							{m.brandMissing({
								font: FONT_NAMES[options.font],
								letters: studio.missing.join(' ')
							})}
							{#if poster && options.font !== 'noto'}
								<button
									type="button"
									class="min-h-11 font-bold text-accent focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent"
									onclick={() => studio.change({ font: 'noto' })}
								>
									{m.brandUseNoto()}
								</button>
							{/if}
						</p>
					{/if}
				</div>
			</details>

			<details open class="group border-t border-line">
				<summary
					class="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-[0.95rem] font-extrabold text-strong focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent [&::-webkit-details-marker]:hidden"
				>
					{m.brandColours()}
					<IconChevronDown
						class="size-4 text-muted transition-transform duration-[180ms] ease-[ease] group-open:rotate-180 motion-reduce:transition-none"
						aria-hidden="true"
					/>
				</summary>
				<div class="grid gap-4 pb-[1.1rem]">
					{@render colour('textColor', poster ? m.brandTextColour() : m.brandLine1())}
					{#if poster}{@render colour('accent', m.brandAccent())}
					{:else}{@render colour('secondaryColor', m.brandLine2())}{/if}
				</div>
			</details>
		{/if}

		<details
			open={!studio.asset.text}
			class={['group border-t border-line', !studio.asset.text && 'mt-[0.6rem]']}
		>
			<summary
				class="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-[0.95rem] font-extrabold text-strong focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent [&::-webkit-details-marker]:hidden"
			>
				{m.brandFrame()}
				<IconChevronDown
					class="size-4 text-muted transition-transform duration-[180ms] ease-[ease] group-open:rotate-180 motion-reduce:transition-none"
					aria-hidden="true"
				/>
			</summary>
			<div class="grid gap-4 pb-[1.1rem]">
				<div class="flex flex-wrap gap-2" role="group" aria-label={m.brandBackground()}>
					<button
						type="button"
						class="min-h-11 rounded-full border border-line bg-card px-[1.05rem] text-[0.85rem] font-bold text-strong aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent"
						aria-pressed={options.background === 'transparent'}
						onclick={() => studio.change({ background: 'transparent' })}
						>{m.brandTransparent()}</button
					>
					<button
						type="button"
						class="min-h-11 rounded-full border border-line bg-card px-[1.05rem] text-[0.85rem] font-bold text-strong aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent"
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
				<label class="block min-w-0 text-[0.85rem] font-bold text-ink">
					<span class="flex justify-between"
						>{m.brandScale()}
						<b class="font-bold tabular-nums text-strong">{percent(options.scale)}</b></span
					>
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
				<label class="block min-w-0 text-[0.85rem] font-bold text-ink">
					<span class="flex justify-between"
						>{m.brandPadding()}
						<b class="font-bold tabular-nums text-strong">{percent(options.padding)}</b></span
					>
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
			<details class="group border-t border-line">
				<summary
					class="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-[0.95rem] font-extrabold text-strong focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent [&::-webkit-details-marker]:hidden"
				>
					{m.brandWatermark()}
					<IconChevronDown
						class="size-4 text-muted transition-transform duration-[180ms] ease-[ease] group-open:rotate-180 motion-reduce:transition-none"
						aria-hidden="true"
					/>
				</summary>
				<div class="grid gap-4 pb-[1.1rem]">
					<label class="block min-w-0 text-[0.85rem] font-bold text-ink">
						{m.brandWatermark()}
						<select
							class="mt-[0.3rem] block min-h-11 w-full rounded-xl border border-line bg-page px-[0.8rem] text-base font-medium text-ink focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent"
							value={options.watermark}
							onchange={(event) =>
								studio.change({ watermark: event.currentTarget.value as PosterWatermark })}
						>
							{#each WATERMARKS as [id, name] (id)}<option value={id}>{name}</option>{/each}
						</select>
					</label>
					{#if options.watermark === 'custom'}
						<label class="block min-w-0 text-[0.85rem] font-bold text-ink">
							{m.brandWatermarkCustom()}
							<input
								type="file"
								class="mt-[0.3rem] block min-h-11 w-full font-medium focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-accent"
								accept="image/png,image/jpeg,image/webp,image/svg+xml"
								onchange={readWatermark}
							/>
						</label>
					{/if}
					<div class="block min-w-0 text-[0.85rem] font-bold text-ink">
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
					<label class="block min-w-0 text-[0.85rem] font-bold text-ink">
						<span class="flex justify-between"
							>{m.brandOpacity()}
							<b class="font-bold tabular-nums text-strong">{percent(options.watermarkOpacity)}</b
							></span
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
