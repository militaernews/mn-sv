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

<section aria-labelledby="{id}-title">
	<h3 id="{id}-title">{m.convSunTitle()}</h3>
	<p class="lead">{m.convSunText()}</p>
	<div class="board">
		<svg viewBox="-64 -64 128 128" role="img" aria-label={m.convSunDial()}>
			<circle class="sky" r={RADIUS} />
			<circle class="height" r={RADIUS / 3} />
			<circle class="height" r={(RADIUS * 2) / 3} />
			{#each [0, 90, 180, 270] as wind (wind)}
				{const angle = $derived((wind * Math.PI) / 180)}
				<text x={Math.sin(angle) * 57} y={-Math.cos(angle) * 57}>{compassPoint(wind, locale)}</text>
			{/each}
			<path class="course" d={path} />
			{#if shadow !== null}
				<line
					class="cast"
					x2={0}
					y2={Math.min(shadow * 12, RADIUS)}
					style:transform="rotate({sun.azimuth}deg)"
				/>
			{/if}
			<circle class="thing" r="2.6" />
			<g
				class={['sun', shadow === null && 'is-down']}
				style:transform="translate({position[0]}px, {position[1]}px)"
			>
				<circle r="9" class="glow" />
				<circle r="5" />
			</g>
		</svg>

		<div class="min-w-0 flex-1">
			<div class="when">
				<label>
					{m.convSunDate()}
					<input
						type="date"
						value={new Date(day).toISOString().slice(0, 10)}
						onchange={(event) => {
							const chosen = Date.parse(`${event.currentTarget.value}T00:00:00Z`);
							if (Number.isFinite(chosen)) set(chosen + minute * 60_000);
						}}
					/>
				</label>
				<label>
					{m.convSunClock()}
					<input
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
					<button type="button" onclick={() => (at = '')}>{m.convNow()}</button>
				{/if}
			</div>
			<div class="track">
				<span class="day-bar" aria-hidden="true">
					{#each spans as span (span.from)}
						<span
							class={span.light}
							style:left="{span.from * 100}%"
							style:width="{(span.to - span.from) * 100}%"
						></span>
					{/each}
				</span>
				<input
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
			<dl>
				{#each facts as fact (fact.label)}
					<div>
						<dt>{fact.label}</dt>
						<dd>{fact.value}</dd>
					</div>
				{/each}
			</dl>
			{#if shadow === null}<p class="down">{m.convSunDown()}</p>{/if}
		</div>
	</div>
</section>

<style>
	section {
		border-top: 1px solid var(--line);
		padding-top: 1.25rem;
	}
	h3 {
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	.lead {
		margin-top: 0.2rem;
		font-size: 0.9rem;
		color: var(--muted);
	}
	.board {
		--sun: #ffc53d;
		--night: color-mix(in srgb, var(--strong) 22%, var(--bg-2));
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1.25rem;
		margin-top: 0.9rem;
	}
	.board > div {
		flex-basis: 16rem;
	}
	svg {
		width: min(100%, 12rem);
		flex: none;
		margin-inline: auto;
	}
	.sky {
		fill: var(--bg-2);
		stroke: var(--line);
	}
	.height {
		fill: none;
		stroke: var(--line);
		stroke-dasharray: 1.5 2.5;
	}
	text {
		fill: var(--muted);
		font-size: 9px;
		font-weight: 800;
		text-anchor: middle;
		dominant-baseline: central;
	}
	.course {
		fill: none;
		stroke: var(--sun);
		stroke-width: 1.6;
		stroke-linecap: round;
		opacity: 0.75;
	}
	.cast {
		stroke: var(--strong);
		stroke-width: 3;
		stroke-linecap: round;
		opacity: 0.7;
	}
	.thing {
		fill: var(--strong);
	}
	.sun circle {
		fill: var(--sun);
	}
	.sun .glow {
		opacity: 0.3;
	}
	.is-down {
		opacity: 0.35;
	}
	.when {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 0.6rem;
	}
	label {
		display: grid;
		gap: 0.25rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	.when input {
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--bg-2);
		padding-inline: 0.7rem;
		font-size: 1rem;
		font-weight: 500;
		color: var(--strong);
	}
	.when button {
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
	}
	.when button:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.track {
		position: relative;
		display: grid;
		height: 2.75rem;
		margin-top: 0.75rem;
		align-items: center;
	}
	.day-bar {
		position: absolute;
		inset-inline: 0;
		overflow: hidden;
		height: 0.9rem;
		border-radius: 999px;
		background: var(--night);
	}
	.day-bar span {
		position: absolute;
		inset-block: 0;
	}
	.day {
		background: var(--sun);
	}
	.dusk {
		background: color-mix(in srgb, var(--sun) 45%, var(--night));
	}
	.track input {
		position: relative;
		width: 100%;
		height: 2.75rem;
		appearance: none;
		background: transparent;
		cursor: pointer;
	}
	.track input::-webkit-slider-thumb {
		width: 1.5rem;
		height: 1.5rem;
		appearance: none;
		border: 3px solid var(--card);
		border-radius: 50%;
		background: var(--strong);
		box-shadow: 0 1px 6px rgb(0 0 0 / 0.35);
	}
	.track input::-moz-range-thumb {
		width: 1.2rem;
		height: 1.2rem;
		border: 3px solid var(--card);
		border-radius: 50%;
		background: var(--strong);
		box-shadow: 0 1px 6px rgb(0 0 0 / 0.35);
	}
	.track input:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -4px;
		border-radius: 999px;
	}
	dl {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
		gap: 0.75rem 1rem;
		margin-top: 0.6rem;
	}
	dt {
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	dd {
		font-size: 1.05rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.down {
		margin-top: 0.6rem;
		font-size: 0.9rem;
		color: var(--muted);
	}
</style>
