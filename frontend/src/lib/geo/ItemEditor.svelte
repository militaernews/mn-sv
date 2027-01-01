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
	const action =
		'inline-flex min-h-10 items-center justify-center gap-[0.4rem] rounded-[0.7rem] bg-accent-soft text-[0.8rem] font-bold transition-colors duration-150 hover:bg-page-2';
</script>

<div class="editor grid gap-[0.6rem] px-[0.65rem] pt-[0.3rem] pb-[0.75rem]">
	<div class="field relative">
		<input
			class="input w-full"
			maxlength="120"
			value={item.name}
			aria-label={m.geoName()}
			placeholder={m.geoName()}
			oninput={(event) => change({ name: event.currentTarget.value }, 'name')}
		/>
		{#if !item.name && single}
			<button
				type="button"
				class="inside absolute top-[3px] right-[3px] bottom-[3px] inline-flex items-center gap-[0.35rem] rounded-[0.5rem] bg-accent-soft px-[0.65rem] text-[0.78rem] font-bold text-strong"
				disabled={naming}
				onclick={nameIt}
			>
				{#if naming}<span class="loading loading-spinner loading-xs" aria-hidden="true"></span>
				{:else}<IconTag aria-hidden="true" />{/if}
				{m.geoNameIt()}
			</button>
		{/if}
	</div>
	<textarea
		class="textarea min-h-[3.2rem] w-full [field-sizing:content]"
		rows="2"
		maxlength="400"
		value={item.note}
		aria-label={m.geoNote()}
		placeholder={m.geoNote()}
		oninput={(event) => change({ note: event.currentTarget.value }, 'note')}></textarea>

	{#if item.kind === 'point'}
		<div
			class="symbols grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-[3px] rounded-[0.8rem] bg-[#1b2f4d] p-1"
			role="group"
			aria-label={m.geoSymbol()}
		>
			{#each SYMBOLS as symbol (symbol)}
				<button
					type="button"
					class={[
						'grid h-10 place-items-center rounded-[0.6rem] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#8fc7ff]',
						item.symbol === symbol
							? 'bg-[rgb(255_255_255/0.18)] outline-2 outline-white outline-offset-[-2px]'
							: 'hover:bg-[rgb(255_255_255/0.12)]'
					]}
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

	<div
		class="colours grid grid-cols-10 gap-[0.35rem] [@media(pointer:coarse)]:grid-cols-[repeat(5,2.75rem)] [@media(pointer:coarse)]:justify-between"
		role="group"
		aria-label={m.geoColour()}
	>
		{#each COLOURS as colour (colour)}
			<button
				type="button"
				class={[
					'aspect-square w-full max-w-11 rounded-full border border-[rgb(10_22_40/0.35)] transition-transform duration-150 hover:scale-110 [background:var(--colour)]',
					item.colour === colour && 'outline-[2.5px] outline-strong outline-offset-2'
				]}
				style:--colour={colour}
				aria-pressed={item.colour === colour}
				aria-label={colour}
				onclick={() => change({ colour })}
			></button>
		{/each}
		<label
			class={[
				'own aspect-square w-full max-w-11 cursor-pointer overflow-hidden rounded-full border border-[rgb(10_22_40/0.35)] transition-transform duration-150 focus-within:outline-2 focus-within:outline-accent focus-within:outline-offset-2 [background:conic-gradient(#ff5f5f,#ffd35f,#6fe07f,#5fd6ff,#8f7bff,#ff6fd0,#ff5f5f)]',
				!COLOURS.some((colour) => colour === item.colour) &&
					'on outline-[2.5px] outline-strong outline-offset-2'
			]}
			title={m.geoOwnColour()}
		>
			<span class="sr-only">{m.geoOwnColour()}</span>
			<input
				class="h-full w-full cursor-pointer opacity-0"
				type="color"
				value={item.colour}
				oninput={(event) => change({ colour: event.currentTarget.value }, 'colour')}
			/>
		</label>
	</div>

	{#if item.kind === 'circle'}
		<label class="row flex min-h-9 items-center justify-between gap-3 text-[0.84rem]">
			<span class="text-muted">{m.geoRadius()}</span>
			<span class="unit inline-flex items-center gap-[0.4rem]">
				<input
					class="input input-sm w-[6.5rem] text-right"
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
		<p class="row flex min-h-9 items-center justify-between gap-3 text-[0.84rem]">
			<span class="text-muted">{item.kind === 'area' ? m.geoArea() : m.geoLength()}</span><b
				>{sizeText(item, localeState.value)}</b
			>
		</p>
	{/if}
	{#if single}
		<label class="row flex min-h-9 items-center justify-between gap-3 text-[0.84rem]">
			<span class="text-muted">{m.geoPlace()}</span>
			<input
				class={['input input-sm place w-[13rem] tabular-nums', wrong && 'input-error']}
				value={formatPoint(place.lat, place.lng, stage.format)}
				aria-invalid={wrong}
				spellcheck="false"
				onchange={(event) => moveTo(event.currentTarget)}
			/>
		</label>
		{#if wrong}<p class="error text-[0.78rem] text-[var(--color-error)]" role="alert">
				{m.geoPlaceWrong()}
			</p>{/if}
	{/if}

	<div class="switches flex flex-wrap gap-x-[1.2rem]">
		{#if item.kind !== 'arrow'}
			<label class="inline-flex min-h-10 cursor-pointer items-center gap-[0.55rem] text-[0.84rem]">
				<input
					type="checkbox"
					class="toggle toggle-sm"
					checked={item.dashed}
					onchange={(event) => change({ dashed: event.currentTarget.checked })}
				/>{m.geoDashed()}
			</label>
		{/if}
		{#if item.kind !== 'point'}
			<label class="inline-flex min-h-10 cursor-pointer items-center gap-[0.55rem] text-[0.84rem]">
				<input
					type="checkbox"
					class="toggle toggle-sm"
					checked={item.size}
					onchange={(event) => change({ size: event.currentTarget.checked })}
				/>{m.geoShowSize()}
			</label>
		{/if}
	</div>

	<div class="actions grid grid-cols-2 gap-[0.4rem]">
		<button type="button" class={[action, 'text-strong']} onclick={() => stage.show([item])}>
			<IconCentre aria-hidden="true" />{m.geoCentre()}
		</button>
		<button type="button" class={[action, 'text-strong']} onclick={duplicate}
			><IconCopy aria-hidden="true" />{m.geoDuplicate()}</button
		>
		<button
			type="button"
			class={[action, 'text-strong']}
			onclick={() => change({ hidden: !item.hidden })}
		>
			{#if item.hidden}<IconEye aria-hidden="true" />{m.geoReveal()}
			{:else}<IconEyeOff aria-hidden="true" />{m.geoHide()}{/if}
		</button>
		<button
			type="button"
			class={['danger', action, 'text-[var(--color-error)]']}
			onclick={() => discard(item.id)}
		>
			<IconTrash aria-hidden="true" />{m.geoDelete()}
		</button>
	</div>

	<details class="group">
		<summary
			class="flex min-h-10 cursor-pointer items-center text-[0.84rem] font-bold before:mr-[0.6rem] before:h-[0.45rem] before:w-[0.45rem] before:rotate-[-45deg] before:border-r-2 before:border-b-2 before:border-solid before:border-current before:content-[''] before:transition-transform before:duration-150 group-open:before:rotate-45"
			>{m.geoElsewhere()}</summary
		>
		<ElsewhereLinks view={{ ...place, zoom: Math.max(13, stage.camera.zoom) }} />
	</details>
</div>
