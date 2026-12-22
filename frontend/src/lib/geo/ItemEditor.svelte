<script lang="ts">
	/** Everything about one item: words, look, place and size. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';
	import IconCentre from '~icons/lucide/crosshair';
	import IconCopy from '~icons/lucide/copy-plus';
	import IconEye from '~icons/lucide/eye';
	import IconEyeOff from '~icons/lucide/eye-off';
	import IconTag from '~icons/lucide/tag';
	import IconTrash from '~icons/lucide/trash-2';
	import { discard } from './actions.js';
	import { COLOURS, SYMBOLS, itemId, moved, type Item, type SymbolId } from './board.js';
	import { formatPoint, parsePoint } from './coords.js';
	import ElsewhereLinks from './ElsewhereLinks.svelte';
	import MarkShapes from './MarkShapes.svelte';
	import { maps } from './maps.svelte.js';
	import { middleOf } from './measure.js';
	import { legendSample } from './picture.js';
	import { placeAt } from './places.js';
	import { sizeText } from './scene.js';
	import { stage } from './stage.svelte.js';
	import { ICONS } from './symbols.js';

	let { item }: { item: Item } = $props();

	const NAMES: Record<SymbolId, () => string> = {
		dot: m.geoSymDot,
		ring: m.geoSymRing,
		burst: m.geoSymBurst,
		flame: m.geoSymFlame,
		bomb: m.geoSymBomb,
		target: m.geoSymTarget,
		swords: m.geoSymSwords,
		tank: m.geoSymTank,
		truck: m.geoSymTruck,
		drone: m.geoSymDrone,
		rocket: m.geoSymRocket,
		plane: m.geoSymPlane,
		helicopter: m.geoSymHelicopter,
		ship: m.geoSymShip,
		radar: m.geoSymRadar,
		shield: m.geoSymShield,
		flag: m.geoSymFlag,
		tent: m.geoSymTent,
		building: m.geoSymBuilding,
		factory: m.geoSymFactory,
		power: m.geoSymPower,
		fuel: m.geoSymFuel,
		bridge: m.geoSymBridge,
		train: m.geoSymTrain,
		hospital: m.geoSymHospital,
		radiation: m.geoSymRadiation,
		camera: m.geoSymCamera,
		question: m.geoSymQuestion
	};
	const single = $derived(item.kind === 'point' || item.kind === 'circle');
	const place = $derived.by(() => {
		const [lng, lat] = single || item.kind === 'area' ? item.points[0] : middleOf(item.points);
		return { lat, lng };
	});
	const change = (patch: Partial<Item>, key = '') => stage.edit(item.id, patch, key);

	let naming = $state(false);
	async function nameIt() {
		naming = true;
		try {
			const found = await placeAt(place, localeState.value);
			if (found) change({ name: found.name });
			else toasts.show(m.geoNothingHere());
		} catch {
			toasts.show(m.geoSearchFailed(), { tone: 'error' });
		} finally {
			naming = false;
		}
	}

	let wrong = $state(false);
	function moveTo(field: HTMLInputElement) {
		const point = parsePoint(field.value);
		wrong = !point;
		if (!point) return;
		change({ points: [[point.lng, point.lat]] });
		stage.goTo(point);
	}

	function duplicate() {
		// A little to the side, so that both can be seen.
		const step = 30 * (360 / (512 * 2 ** stage.camera.zoom));
		stage.add({ ...moved(item, step, -step * 0.6), id: itemId() });
	}
</script>

<div class="editor">
	<div class="field">
		<input
			class="input w-full"
			maxlength="120"
			value={item.name}
			aria-label={m.geoName()}
			placeholder={m.geoName()}
			oninput={(event) => change({ name: event.currentTarget.value }, 'name')}
		/>
		{#if !item.name && single}
			<button type="button" class="inside" disabled={naming} onclick={nameIt}>
				{#if naming}<span class="loading loading-spinner loading-xs" aria-hidden="true"></span>
				{:else}<IconTag aria-hidden="true" />{/if}
				{m.geoNameIt()}
			</button>
		{/if}
	</div>
	<textarea
		class="textarea w-full"
		rows="2"
		maxlength="400"
		value={item.note}
		aria-label={m.geoNote()}
		placeholder={m.geoNote()}
		oninput={(event) => change({ note: event.currentTarget.value }, 'note')}></textarea>

	{#if item.kind === 'point'}
		<div class="symbols" role="group" aria-label={m.geoSymbol()}>
			{#each SYMBOLS as symbol (symbol)}
				<button
					type="button"
					aria-pressed={item.symbol === symbol}
					aria-label={NAMES[symbol]()}
					title={NAMES[symbol]()}
					onclick={() => change({ symbol })}
				>
					<svg width="30" height="30" aria-hidden="true">
						<MarkShapes
							marks={legendSample(
								{ ...item, symbol, dashed: false },
								[15, 15],
								1.4,
								ICONS,
								localeState.value
							)}
						/>
					</svg>
				</button>
			{/each}
		</div>
	{/if}

	<div class="colours" role="group" aria-label={m.geoColour()}>
		{#each COLOURS as colour (colour)}
			<button
				type="button"
				style:--colour={colour}
				aria-pressed={item.colour === colour}
				aria-label={colour}
				onclick={() => change({ colour })}
			></button>
		{/each}
		<label
			class={['own', !COLOURS.some((colour) => colour === item.colour) && 'on']}
			title={m.geoOwnColour()}
		>
			<span class="sr-only">{m.geoOwnColour()}</span>
			<input
				type="color"
				value={item.colour}
				oninput={(event) => change({ colour: event.currentTarget.value }, 'colour')}
			/>
		</label>
	</div>

	{#if item.kind === 'circle'}
		<label class="row">
			<span>{m.geoRadius()}</span>
			<span class="unit">
				<input
					class="input input-sm"
					type="number"
					min="0.001"
					step="any"
					inputmode="decimal"
					value={Number((item.radius / 1000).toPrecision(4))}
					oninput={(event) => {
						const radius = event.currentTarget.valueAsNumber * 1000;
						if (radius > 0) change({ radius: Math.min(radius, 20_000_000) }, 'radius');
					}}
				/> km
			</span>
		</label>
	{:else if item.kind !== 'point'}
		<p class="row">
			<span>{item.kind === 'area' ? m.geoArea() : m.geoLength()}</span><b
				>{sizeText(item, localeState.value)}</b
			>
		</p>
	{/if}
	{#if single}
		<label class="row">
			<span>{m.geoPlace()}</span>
			<input
				class={['input input-sm place', wrong && 'input-error']}
				value={formatPoint(place.lat, place.lng, stage.format)}
				aria-invalid={wrong}
				spellcheck="false"
				onchange={(event) => moveTo(event.currentTarget)}
			/>
		</label>
		{#if wrong}<p class="error" role="alert">{m.geoPlaceWrong()}</p>{/if}
	{/if}

	<div class="switches">
		{#if item.kind !== 'arrow'}
			<label>
				<input
					type="checkbox"
					class="toggle toggle-sm"
					checked={item.dashed}
					onchange={(event) => change({ dashed: event.currentTarget.checked })}
				/>{m.geoDashed()}
			</label>
		{/if}
		{#if item.kind !== 'point'}
			<label>
				<input
					type="checkbox"
					class="toggle toggle-sm"
					checked={item.size}
					onchange={(event) => change({ size: event.currentTarget.checked })}
				/>{m.geoShowSize()}
			</label>
		{/if}
	</div>

	<div class="actions">
		<button type="button" onclick={() => stage.show([item])}>
			<IconCentre aria-hidden="true" />{m.geoCentre()}
		</button>
		<button type="button" onclick={duplicate}
			><IconCopy aria-hidden="true" />{m.geoDuplicate()}</button
		>
		<button type="button" onclick={() => change({ hidden: !item.hidden })}>
			{#if item.hidden}<IconEye aria-hidden="true" />{m.geoReveal()}
			{:else}<IconEyeOff aria-hidden="true" />{m.geoHide()}{/if}
		</button>
		<button type="button" class="danger" onclick={() => discard(item.id)}>
			<IconTrash aria-hidden="true" />{m.geoDelete()}
		</button>
	</div>

	<details>
		<summary>{m.geoElsewhere()}</summary>
		<ElsewhereLinks view={{ ...place, zoom: Math.max(13, stage.camera.zoom) }} />
	</details>
</div>

<style>
	.editor {
		display: grid;
		gap: 0.6rem;
		padding: 0.3rem 0.65rem 0.75rem;
	}
	.field {
		position: relative;
	}
	.inside {
		position: absolute;
		inset: 3px 3px 3px auto;
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		padding-inline: 0.65rem;
		border-radius: 0.5rem;
		background: var(--accent-soft);
		color: var(--strong);
		font-size: 0.78rem;
		font-weight: 700;
	}
	textarea {
		min-height: 3.2rem;
		field-sizing: content;
	}
	.symbols {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(2.5rem, 1fr));
		gap: 3px;
		padding: 4px;
		border-radius: 0.8rem;
		background: #1b2f4d;
	}
	.symbols button {
		display: grid;
		height: 2.5rem;
		place-items: center;
		border-radius: 0.6rem;
		transition: background-color 150ms;
	}
	.symbols button:hover {
		background: rgb(255 255 255 / 0.12);
	}
	.symbols button[aria-pressed='true'] {
		background: rgb(255 255 255 / 0.18);
		outline: 2px solid #ffffff;
		outline-offset: -2px;
	}
	.symbols button:focus-visible {
		outline: 2px solid #8fc7ff;
	}
	.colours {
		display: grid;
		grid-template-columns: repeat(10, minmax(0, 1fr));
		gap: 0.35rem;
	}
	.colours button,
	.own {
		width: 100%;
		max-width: 2.75rem;
		aspect-ratio: 1;
		border: 1px solid rgb(10 22 40 / 0.35);
		border-radius: 999px;
		background: var(--colour);
		transition: transform 150ms;
	}
	.colours button:hover {
		transform: scale(1.1);
	}
	.colours [aria-pressed='true'],
	.own.on {
		outline: 2.5px solid var(--strong);
		outline-offset: 2px;
	}
	.own {
		overflow: hidden;
		background: conic-gradient(#ff5f5f, #ffd35f, #6fe07f, #5fd6ff, #8f7bff, #ff6fd0, #ff5f5f);
		cursor: pointer;
	}
	.own:focus-within {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.own input {
		width: 100%;
		height: 100%;
		opacity: 0;
		cursor: pointer;
	}
	.row {
		display: flex;
		min-height: 2.25rem;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		font-size: 0.84rem;
	}
	.row > span:first-child {
		color: var(--muted);
	}
	.unit {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	.unit input {
		width: 6.5rem;
		text-align: right;
	}
	.place {
		width: 13rem;
		font-variant-numeric: tabular-nums;
	}
	.error {
		color: var(--color-error);
		font-size: 0.78rem;
	}
	.switches {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1.2rem;
	}
	.switches label {
		display: inline-flex;
		min-height: 2.5rem;
		align-items: center;
		gap: 0.55rem;
		font-size: 0.84rem;
		cursor: pointer;
	}
	.actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.4rem;
	}
	.actions button {
		display: inline-flex;
		min-height: 2.5rem;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		border-radius: 0.7rem;
		background: var(--accent-soft);
		color: var(--strong);
		font-size: 0.8rem;
		font-weight: 700;
		transition: background-color 150ms;
	}
	.actions button:hover {
		background: var(--bg-2);
	}
	.actions .danger {
		color: var(--color-error);
	}
	summary {
		display: flex;
		min-height: 2.5rem;
		align-items: center;
		font-size: 0.84rem;
		font-weight: 700;
		cursor: pointer;
	}
	summary::before {
		content: '';
		width: 0.45rem;
		height: 0.45rem;
		margin-right: 0.6rem;
		border: solid currentcolor;
		border-width: 0 2px 2px 0;
		transform: rotate(-45deg);
		transition: transform 150ms;
	}
	details[open] summary::before {
		transform: rotate(45deg);
	}
	@media (pointer: coarse) {
		.colours {
			grid-template-columns: repeat(5, 2.75rem);
			justify-content: space-between;
		}
	}
</style>
