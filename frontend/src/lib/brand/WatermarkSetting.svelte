<script lang="ts">
	/** The watermark that Chart and Geo draw: everybody sees it, people with the brand right
	 *  change it. */
	import { onMount } from 'svelte';
	import IconSave from '~icons/lucide/save';
	import Slider from '#lib/Slider.svelte';
	import {
		DEFAULT_CHART_WATERMARK,
		WATERMARK_ASSETS,
		watermarkAspect,
		watermarkSrc,
		type ChartWatermark,
		type WatermarkAsset
	} from '#lib/brandWatermark.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getInitData } from '#lib/telegram.js';
	import CornerPicker from './CornerPicker.svelte';
	import { CORNER_NAMES } from './names.js';
	import Watermark from './Watermark.svelte';

	let { allowed = $bindable(false) }: { /** The viewer has the brand right. */ allowed?: boolean } =
		$props();

	let watermark = $state<ChartWatermark>({ ...DEFAULT_CHART_WATERMARK });
	let stored = $state.raw<ChartWatermark>({ ...DEFAULT_CHART_WATERMARK });
	let status = $state<'' | 'saving' | 'saved' | 'failed'>('');
	const changed = $derived(JSON.stringify(watermark) !== JSON.stringify(stored));

	const NAMES: Record<WatermarkAsset, () => string> = {
		wordmark: m.brandAssetWordmark,
		'wordmark-white': m.brandAssetWordmarkWhite,
		'wordmark-dark': m.brandAssetWordmarkDark,
		logo: m.brandWatermarkLogo,
		none: m.brandWatermarkNone
	};

	function take(next: ChartWatermark) {
		stored = next;
		watermark = { ...next, positions: [...next.positions] };
	}
	onMount(async () => {
		try {
			const response = await fetch('/api/brand/config', {
				headers: { 'x-telegram-init-data': getInitData() }
			});
			if (!response.ok) return;
			const data = (await response.json()) as { custom: boolean; watermark?: ChartWatermark };
			allowed = data.custom;
			if (data.watermark) take(data.watermark);
		} catch {
			// Offline: the page still shows the standard watermark.
		}
	});

	async function save() {
		if (!changed || status === 'saving') return;
		status = 'saving';
		try {
			const response = await fetch('/api/brand/config', {
				method: 'PUT',
				headers: {
					'content-type': 'application/json',
					'x-telegram-init-data': getInitData()
				},
				body: JSON.stringify({ watermark })
			});
			if (!response.ok) throw new Error(`Save failed (${response.status})`);
			take(((await response.json()) as { watermark: ChartWatermark }).watermark);
			status = 'saved';
		} catch {
			status = 'failed';
		}
	}
</script>

<section aria-labelledby="brand-chart-watermark">
	<h2 id="brand-chart-watermark">{m.brandChartWatermark()}</h2>
	<p>{m.brandChartWatermarkText()}</p>

	<div
		class="mt-4 grid gap-5 rounded-[1.4rem] border border-line bg-card p-3 min-[720px]:grid-cols-2 min-[720px]:items-center min-[720px]:p-4"
	>
		<div
			class="relative min-h-60 overflow-hidden rounded-2xl bg-[#06142a] px-6 py-[2.6rem] [forced-color-adjust:none]"
			role="img"
			aria-label="{m.brandPreview()}: {m.brandChartWatermark()}, {NAMES[watermark.asset]()}"
		>
			<i class="mx-auto block h-[0.6rem] w-[45%] rounded-full bg-[#e6f6ff] opacity-80"></i><i
				class="mx-auto mt-2 block h-[0.4rem] w-[28%] rounded-full bg-[#9fb6c9] opacity-80"
			></i>
			<div class="mt-[1.4rem] grid gap-2">
				{#each [80, 62, 45, 30, 18] as share (share)}<i
						class="block h-3 rounded-[0.25rem] bg-[#2ec5ff] opacity-70"
						style:width="{share}%"
					></i>{/each}
			</div>
			<Watermark {watermark} height={20} />
		</div>

		{#if allowed}
			<div class="grid min-w-0 gap-[1.1rem] px-[0.35rem] pb-[0.35rem]">
				<fieldset>
					<legend class="text-[0.85rem] font-bold">{m.brandWatermark()}</legend>
					{#each WATERMARK_ASSETS as asset (asset)}
						{const src = $derived(watermarkSrc(asset))}
						<label
							class="flex min-h-[2.9rem] cursor-pointer items-center gap-3 rounded-xl px-[0.4rem] text-[0.9rem] font-semibold hover:bg-accent-soft"
						>
							<input
								type="radio"
								class="radio radio-sm"
								name="chart-watermark"
								value={asset}
								bind:group={watermark.asset}
							/>
							<span
								class="grid h-[1.9rem] w-[6.4rem] flex-none place-items-center rounded-[0.4rem] bg-[#06142a]"
								aria-hidden="true"
							>
								{#if src}
									<img
										{src}
										alt=""
										style:height="18px"
										style:width="{18 * watermarkAspect(asset)}px"
									/>
								{/if}
							</span>
							<span class="min-w-0">{NAMES[asset]()}</span>
						</label>
					{/each}
				</fieldset>

				<div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-x-6 gap-y-4">
					<div class="text-[0.85rem] font-bold">
						{m.brandCorners()}
						<CornerPicker
							bind:value={watermark.positions}
							label={m.brandCorners()}
							labelFor={(corner) => CORNER_NAMES[corner]()}
							disabled={watermark.asset === 'none'}
						/>
						<p class="mt-[0.3rem] text-[0.85rem] font-normal text-muted">{m.brandCornersHint()}</p>
					</div>
					<label class="text-[0.85rem] font-bold">
						<span class="flex justify-between">
							{m.brandOpacity()} <b>{Math.round(watermark.opacity * 100)} %</b>
						</span>
						<Slider
							bind:value={
								() => Math.round(watermark.opacity * 100),
								(value) => (watermark.opacity = value / 100)
							}
							min={10}
							max={100}
							step={5}
							disabled={watermark.asset === 'none'}
							valuetext="{Math.round(watermark.opacity * 100)} %"
						/>
					</label>
				</div>

				<div class="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2 text-[0.9rem]">
					<button
						type="button"
						class="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-[1.2rem] font-bold text-accent-ink transition-transform duration-150 ease-[ease] active:scale-[0.97] aria-disabled:cursor-default aria-disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
						aria-disabled={!changed}
						onclick={save}
					>
						<IconSave class="size-4" aria-hidden="true" />{m.brandSave()}
					</button>
					{#if changed && status !== 'saving'}
						<button
							type="button"
							class="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-[1.2rem] font-bold text-strong focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent"
							onclick={() => {
								take(stored);
								status = '';
							}}>{m.brandDiscard()}</button
						>
					{/if}
					<p aria-live="polite">
						{#if status === 'failed'}{m.brandWatermarkFailed()}
						{:else if changed}{m.brandWatermarkUnsaved()}
						{:else if status === 'saved'}{m.brandWatermarkSaved()}{/if}
					</p>
				</div>
			</div>
		{:else}
			<div>
				<p class="font-bold text-strong">{NAMES[watermark.asset]()}</p>
				<p class="mt-[0.3rem] text-[0.85rem] font-normal text-muted">
					{m.brandChartWatermarkReadOnly()}
				</p>
			</div>
		{/if}
	</div>
</section>
