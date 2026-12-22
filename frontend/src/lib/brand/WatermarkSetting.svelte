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
	<p class="lead">{m.brandChartWatermarkText()}</p>

	<div class="setting">
		<div
			class="mock"
			role="img"
			aria-label="{m.brandPreview()}: {m.brandChartWatermark()}, {NAMES[watermark.asset]()}"
		>
			<i class="title"></i><i class="title is-short"></i>
			<div class="bars">
				{#each [80, 62, 45, 30, 18] as share (share)}<i style:width="{share}%"></i>{/each}
			</div>
			<Watermark {watermark} height={20} />
		</div>

		{#if allowed}
			<div class="form">
				<fieldset>
					<legend>{m.brandWatermark()}</legend>
					{#each WATERMARK_ASSETS as asset (asset)}
						{const src = $derived(watermarkSrc(asset))}
						<label class="option">
							<input
								type="radio"
								class="radio radio-sm"
								name="chart-watermark"
								value={asset}
								bind:group={watermark.asset}
							/>
							<span class="thumb" aria-hidden="true">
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

				<div class="where">
					<div class="name">
						{m.brandCorners()}
						<CornerPicker
							bind:value={watermark.positions}
							label={m.brandCorners()}
							labelFor={(corner) => CORNER_NAMES[corner]()}
							disabled={watermark.asset === 'none'}
						/>
						<p class="hint">{m.brandCornersHint()}</p>
					</div>
					<label class="name">
						<span class="spread">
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

				<div class="end">
					<button type="button" class="save" aria-disabled={!changed} onclick={save}>
						<IconSave class="size-4" aria-hidden="true" />{m.brandSave()}
					</button>
					{#if changed && status !== 'saving'}
						<button
							type="button"
							class="discard"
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
				<p class="now">{NAMES[watermark.asset]()}</p>
				<p class="hint">{m.brandChartWatermarkReadOnly()}</p>
			</div>
		{/if}
	</div>
</section>

<style>
	.setting {
		display: grid;
		gap: 1.25rem;
		margin-top: 1rem;
		border: 1px solid var(--line);
		border-radius: 1.4rem;
		background: var(--card);
		padding: 0.75rem;
	}
	/* The colours of the charts themselves: they are always drawn on navy. */
	.mock {
		position: relative;
		min-height: 15rem;
		overflow: hidden;
		border-radius: 1rem;
		background: #06142a;
		padding: 2.6rem 1.5rem;
		forced-color-adjust: none;
	}
	.mock i {
		display: block;
		border-radius: 999px;
	}
	.title {
		width: 45%;
		height: 0.6rem;
		margin-inline: auto;
		background: #e6f6ff;
		opacity: 0.8;
	}
	.title.is-short {
		width: 28%;
		height: 0.4rem;
		margin-top: 0.5rem;
		background: #9fb6c9;
	}
	.bars {
		display: grid;
		gap: 0.5rem;
		margin-top: 1.4rem;
	}
	.bars i {
		height: 0.75rem;
		border-radius: 0.25rem;
		background: #2ec5ff;
		opacity: 0.7;
	}
	.form {
		display: grid;
		gap: 1.1rem;
		min-width: 0;
		padding: 0 0.35rem 0.35rem;
	}
	legend,
	.name {
		font-size: 0.85rem;
		font-weight: 700;
	}
	.option {
		display: flex;
		min-height: 2.9rem;
		cursor: pointer;
		align-items: center;
		gap: 0.75rem;
		border-radius: 0.75rem;
		padding-inline: 0.4rem;
		font-size: 0.9rem;
		font-weight: 600;
	}
	.option:hover {
		background: var(--accent-soft);
	}
	.thumb {
		display: grid;
		width: 6.4rem;
		height: 1.9rem;
		flex: none;
		place-items: center;
		border-radius: 0.4rem;
		background: #06142a;
	}
	.where {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 9.5rem), 1fr));
		gap: 1rem 1.5rem;
	}
	.spread {
		display: flex;
		justify-content: space-between;
	}
	.hint {
		margin-top: 0.3rem;
		font-size: 0.85rem;
		font-weight: 400;
		color: var(--muted);
	}
	.now {
		font-weight: 700;
		color: var(--strong);
	}
	.end {
		display: flex;
		min-height: 2.75rem;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
		font-size: 0.9rem;
	}
	.save,
	.discard {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border-radius: 999px;
		padding-inline: 1.2rem;
		font-weight: 700;
	}
	.save {
		background: var(--accent);
		color: var(--accent-ink);
		transition: transform 150ms ease;
	}
	.save:active {
		transform: scale(0.97);
	}
	.save[aria-disabled='true'] {
		opacity: 0.5;
		cursor: default;
	}
	.discard {
		border: 1px solid var(--line);
		color: var(--strong);
	}
	.save:focus-visible,
	.discard:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	@media (min-width: 720px) {
		.setting {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			align-items: center;
			padding: 1rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.save {
			transition: none;
		}
	}
</style>
