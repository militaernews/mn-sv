<script lang="ts">
	/** Sun and shadow at a place through a day, to check a picture against the time it claims. */
	import { compassPoint, type LatLon } from '../coords.js';
	import { localeState } from '../locale.svelte.js';
	import { m } from '../paraglide/messages.js';
	import { lightOfDay, shadowLength, sunAt } from './sun.js';

	let {
		place,
		now,
		at = $bindable('')
	}: {
		place: LatLon;
		now: number;
		/** The moment in UTC as `2026-12-22T12:30`; empty follows the clock. */
		at?: string;
	} = $props();

	const DAY = 86_400_000;
	const id = $props.id();
	const locale = $derived(localeState.value);

	const ms = $derived.by(() => {
		const chosen = Date.parse(`${at}:00Z`);
		return Number.isFinite(chosen) ? chosen : Math.floor(now / 60_000) * 60_000;
	});
	const day = $derived(Math.floor(ms / DAY) * DAY);
	const minute = $derived((ms - day) / 60_000);
	const clock = $derived(new Date(ms).toISOString().slice(11, 16));
	const sun = $derived(sunAt(ms, place));
	const shadow = $derived(shadowLength(sun.height));
	const spans = $derived(lightOfDay(day, place));

	const set = (moment: number) => (at = new Date(moment).toISOString().slice(0, 16));

	/** The sky as a disc: the zenith in the middle, the horizon at the edge, north at the top. */
	const RADIUS = 50;
	const onSky = ({ height, azimuth }: { height: number; azimuth: number }) => {
		const distance = ((90 - Math.max(height, 0)) / 90) * RADIUS;
		const angle = (azimuth * Math.PI) / 180;
		return [Math.sin(angle) * distance, -Math.cos(angle) * distance];
	};
	/** The way of the sun over the horizon; a day in the far north can have two pieces. */
	const path = $derived.by(() => {
		let line = '';
		let open = false;
		for (let i = 0; i <= 144; i++) {
			const here = sunAt(day + (i / 144) * DAY, place);
			if (here.height > 0) {
				const [x, y] = onSky(here);
				line += `${open ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
			}
			open = here.height > 0;
		}
		return line;
	});
	const position = $derived(onSky(sun));
	const number = (value: number, digits = 0) =>
		new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);
	const direction = (azimuth: number) => `${compassPoint(azimuth, locale)} (${number(azimuth)}°)`;
	const facts = $derived([
		{ label: m.convSunHeight(), value: `${number(sun.height, 1)}°` },
		{ label: m.convSunFrom(), value: direction(sun.azimuth) },
		...(shadow === null
			? []
			: [
					{ label: m.convShadowTo(), value: direction((sun.azimuth + 180) % 360) },
					{ label: m.convShadowLength(), value: `${number(shadow, shadow < 10 ? 2 : 0)} m` }
				])
	]);
</script>

<section class="border-t border-line pt-5" aria-labelledby="{id}-title">
	<h3 id="{id}-title" class="text-[1.05rem] font-extrabold text-strong">{m.convSunTitle()}</h3>
	<p class="mt-[0.2rem] text-[0.9rem] text-muted">{m.convSunText()}</p>
	<div
		class="mt-[0.9rem] flex flex-wrap items-center gap-5 [--sun:#ffc53d] [--night:color-mix(in_srgb,var(--strong)_22%,var(--bg-2))]"
	>
		<svg
			class="mx-auto w-[min(100%,12rem)] flex-none"
			viewBox="-64 -64 128 128"
			role="img"
			aria-label={m.convSunDial()}
		>
			<circle class="[fill:var(--bg-2)] [stroke:var(--line)]" r={RADIUS} />
			<circle class="[fill:none] [stroke:var(--line)] [stroke-dasharray:1.5_2.5]" r={RADIUS / 3} />
			<circle
				class="[fill:none] [stroke:var(--line)] [stroke-dasharray:1.5_2.5]"
				r={(RADIUS * 2) / 3}
			/>
			{#each [0, 90, 180, 270] as wind (wind)}
				{const angle = $derived((wind * Math.PI) / 180)}
				<text
					class="[fill:var(--muted)] text-[9px] font-extrabold [text-anchor:middle] [dominant-baseline:central]"
					x={Math.sin(angle) * 57}
					y={-Math.cos(angle) * 57}>{compassPoint(wind, locale)}</text
				>
			{/each}
			<path
				class="[fill:none] [stroke:var(--sun)] [stroke-width:1.6] [stroke-linecap:round] opacity-75"
				d={path}
			/>
			{#if shadow !== null}
				<line
					class="[stroke:var(--strong)] [stroke-width:3] [stroke-linecap:round] opacity-70"
					x2={0}
					y2={Math.min(shadow * 12, RADIUS)}
					style:transform="rotate({sun.azimuth}deg)"
				/>
			{/if}
			<circle class="[fill:var(--strong)]" r="2.6" />
			<g
				class={shadow === null ? 'opacity-35' : undefined}
				style:transform="translate({position[0]}px, {position[1]}px)"
			>
				<circle r="9" class="[fill:var(--sun)] opacity-30" />
				<circle r="5" class="[fill:var(--sun)]" />
			</g>
		</svg>

		<div class="min-w-0 grow shrink basis-64">
			<div class="flex flex-wrap items-end gap-[0.6rem]">
				<label class="grid gap-1 text-[0.8rem] font-bold text-muted">
					{m.convSunDate()}
					<input
						class="min-h-11 rounded-xl border border-line bg-page-2 px-[0.7rem] text-base font-medium text-strong"
						type="date"
						value={new Date(day).toISOString().slice(0, 10)}
						onchange={(event) => {
							const chosen = Date.parse(`${event.currentTarget.value}T00:00:00Z`);
							if (Number.isFinite(chosen)) set(chosen + minute * 60_000);
						}}
					/>
				</label>
				<label class="grid gap-1 text-[0.8rem] font-bold text-muted">
					{m.convSunClock()}
					<input
						class="min-h-11 rounded-xl border border-line bg-page-2 px-[0.7rem] text-base font-medium text-strong"
						type="time"
						value={clock}
						onchange={(event) => {
							const chosen = Date.parse(
								`${new Date(day).toISOString().slice(0, 10)}T${event.currentTarget.value}:00Z`
							);
							if (Number.isFinite(chosen)) set(chosen);
						}}
					/>
				</label>
				{#if at}
					<button
						type="button"
						class="min-h-11 rounded-full border border-line px-4 text-sm font-bold text-strong hover:border-accent hover:text-accent"
						onclick={() => (at = '')}>{m.convNow()}</button
					>
				{/if}
			</div>
			<div class="relative mt-3 grid h-11 items-center">
				<span
					class="absolute inset-x-0 h-[0.9rem] overflow-hidden rounded-full bg-[var(--night)]"
					aria-hidden="true"
				>
					{#each spans as span (span.from)}
						<span
							class={[
								'absolute inset-y-0',
								span.light === 'day'
									? 'bg-[var(--sun)]'
									: span.light === 'dusk'
										? 'bg-[color-mix(in_srgb,var(--sun)_45%,var(--night))]'
										: 'bg-[var(--night)]'
							]}
							style:left="{span.from * 100}%"
							style:width="{(span.to - span.from) * 100}%"
						></span>
					{/each}
				</span>
				<input
					class="relative h-11 w-full cursor-pointer appearance-none bg-transparent focus-visible:rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-accent [&::-moz-range-thumb]:h-[1.2rem] [&::-moz-range-thumb]:w-[1.2rem] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-solid [&::-moz-range-thumb]:border-card [&::-moz-range-thumb]:bg-strong [&::-moz-range-thumb]:shadow-[0_1px_6px_rgba(0,0,0,0.35)] [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-solid [&::-webkit-slider-thumb]:border-card [&::-webkit-slider-thumb]:bg-strong [&::-webkit-slider-thumb]:shadow-[0_1px_6px_rgba(0,0,0,0.35)]"
					type="range"
					min="0"
					max="1435"
					step="5"
					aria-label={m.convSunClock()}
					aria-valuetext={clock}
					value={minute}
					oninput={(event) => set(day + event.currentTarget.valueAsNumber * 60_000)}
				/>
			</div>
			<dl class="mt-[0.6rem] grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-x-4 gap-y-3">
				{#each facts as fact (fact.label)}
					<div>
						<dt class="text-[0.8rem] font-bold text-muted">{fact.label}</dt>
						<dd class="text-[1.05rem] font-extrabold text-strong tabular-nums">{fact.value}</dd>
					</div>
				{/each}
			</dl>
			{#if shadow === null}<p class="mt-[0.6rem] text-[0.9rem] text-muted">
					{m.convSunDown()}
				</p>{/if}
		</div>
	</div>
</section>
