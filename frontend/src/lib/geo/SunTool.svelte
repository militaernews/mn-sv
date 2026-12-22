<script lang="ts">
	/** Where the sun stands at a place and time, and which times fit a measured shadow. */
	import { untrack } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import IconArrow from '~icons/lucide/arrow-up';
	import IconPause from '~icons/lucide/pause';
	import IconPlay from '~icons/lucide/play';
	import IconRuler from '~icons/lucide/ruler';
	import IconX from '~icons/lucide/x';
	import { ZONES, clockText, fromClock, toClock } from './clock.js';
	import { sunDial } from './dial.js';
	import { bearing, distance, formatDistance, type LngLat } from './measure.js';
	import { polyline } from './scene.js';
	import { stage } from './stage.svelte.js';
	import { shadowDays, shadowDirection, shadowLength, shadowTimes, sunAt, sunDay } from './sun.js';

	const own = Intl.DateTimeFormat().resolvedOptions().timeZone;
	const zones = ZONES.some((id) => id === own) ? [...ZONES] : [...ZONES, own];
	const NAMES: Record<string, () => string> = {
		UTC: () => 'UTC',
		'Europe/Kyiv': m.geoZoneKyiv,
		'Europe/Moscow': m.geoZoneMoscow,
		'Europe/Berlin': m.geoZoneBerlin
	};
	const zoneName = (id: string) => NAMES[id]?.() ?? id.split('/').at(-1)!.replaceAll('_', ' ');

	let zone = $state('Europe/Kyiv');
	const start = toClock(Date.now(), 'Europe/Kyiv');
	let day = $state(start.day);
	let minutes = $state(start.minutes);
	let height = $state<number | null>(10);
	/** Foot of an object and the tip of its shadow. */
	let shade = $state.raw<[LngLat, LngLat] | null>(null);

	const place = $derived.by(() => {
		const point = shade?.[0] ?? (stage.item?.kind === 'point' ? stage.item.points[0] : null);
		return point ? { lng: point[0], lat: point[1] } : stage.centre;
	});
	const midnight = $derived(Date.parse(`${day}T00:00:00Z`));
	const time = $derived(fromClock(day, Math.round(minutes), zone));
	const sun = $derived(sunAt(time, place));
	const edges = $derived(sunDay(midnight, place));
	const clock = (moment: number) => clockText(toClock(moment, zone).minutes);
	const shadow = $derived(shadowLength(height || 1, sun.elevation));
	const degrees = (value: number) => `${Math.round(value)}°`;

	/** Night, day and night along the slider. */
	const track = $derived.by(() => {
		if (edges.always) return edges.always === 'up' ? '#f6c945' : '#1c3354';
		const [rise, set] = [edges.rise, edges.set].map((moment) =>
			moment === null ? 0 : toClock(moment, zone).minutes / 14.4
		);
		const [night, light] = ['#1c3354', '#f6c945'];
		return rise < set
			? `linear-gradient(90deg, ${night} ${rise - 2}%, ${light} ${rise + 2}%, ${light} ${set - 2}%, ${night} ${set + 2}%)`
			: `linear-gradient(90deg, ${light} ${set - 2}%, ${night} ${set + 2}%, ${night} ${rise - 2}%, ${light} ${rise + 2}%)`;
	});

	/* ---------- A whole day in motion ---------- */

	let playing = $state(false);
	$effect(() => {
		if (!playing) return;
		let last = performance.now();
		let frame = requestAnimationFrame(function step(now) {
			minutes = (untrack(() => minutes) + (now - last) * 0.09) % 1440;
			last = now;
			frame = requestAnimationFrame(step);
		});
		return () => cancelAnimationFrame(frame);
	});

	/* ---------- Drawn over the map ---------- */

	$effect(() => {
		const middle = stage.project([place.lng, place.lat]);
		const { free, camera } = stage;
		if (!middle) {
			stage.guide = [];
			return;
		}
		const marks = sunDial({
			middle,
			radius: Math.max(70, Math.min(150, Math.min(free.w, free.h) * 0.36)),
			bearing: camera.bearing,
			place,
			day: midnight,
			time,
			clock,
			north: m.geoNorthLetter()
		});
		const line = shade?.map((point) => stage.project(point));
		if (line?.[0] && line[1]) {
			const d = polyline([line[0], line[1]]);
			marks.push(
				{ kind: 'path', d, stroke: '#ffffff', width: 6 },
				{ kind: 'path', d, stroke: '#ff5fd2', width: 3 }
			);
		}
		stage.guide = marks;
	});
	$effect(() => () => {
		stage.guide = [];
		if (stage.asking?.by === 'sun') stage.asking = null;
	});

	/* ---------- The time from a shadow ---------- */

	function measure() {
		stage.take('select');
		shade = null;
		stage.asking = {
			by: 'sun',
			text: m.geoShadeFoot(),
			answer: (from) => {
				stage.asking = {
					by: 'sun',
					text: m.geoShadeTip(),
					answer: (to) => {
						stage.asking = null;
						if (distance(from, to) > 0.2) shade = [from, to];
					}
				};
			}
		};
	}
	const measured = $derived(
		shade && {
			direction: bearing(shade[0], shade[1]),
			length: distance(shade[0], shade[1]),
			ratio: height ? distance(shade[0], shade[1]) / height : null
		}
	);
	const times = $derived(measured && shadowTimes(midnight, place, measured));
	const year = $derived(Number(day.slice(0, 4)));
	const days = $derived(
		measured?.ratio ? shadowDays(year, place, measured.direction, measured.ratio) : []
	);
	function goTo(moment: number) {
		({ day, minutes } = toClock(moment, zone));
		playing = false;
	}
	const dayName = (moment: number) =>
		new Date(moment).toLocaleDateString(localeState.value, {
			timeZone: zone,
			day: 'numeric',
			month: 'long'
		});
</script>

<p class="quiet">
	{stage.item?.kind === 'point' && !shade ? m.geoSunAtPoint() : m.geoSunAtMiddle()}
</p>
<div class="when">
	<input
		type="date"
		class="input input-sm"
		bind:value={() => day, (value) => value && (day = value)}
		aria-label={m.geoSunDay()}
	/>
	<select class="select select-sm" bind:value={zone} aria-label={m.geoSunZone()}>
		{#each zones as id (id)}<option value={id}>{zoneName(id)}</option>{/each}
	</select>
</div>
<div class="time">
	<button
		type="button"
		aria-label={playing ? m.geoSunPause() : m.geoSunPlay()}
		title={playing ? m.geoSunPause() : m.geoSunPlay()}
		onclick={() => (playing = !playing)}
	>
		{#if playing}<IconPause aria-hidden="true" />{:else}<IconPlay aria-hidden="true" />{/if}
	</button>
	<input
		type="range"
		min="0"
		max="1435"
		step="5"
		style:--track={track}
		value={minutes}
		aria-label={m.geoSunTime()}
		aria-valuetext={clockText(Math.floor(minutes))}
		oninput={(event) => {
			playing = false;
			minutes = event.currentTarget.valueAsNumber;
		}}
	/>
	<output>{clockText(Math.floor(minutes))}</output>
</div>
<dl>
	<div>
		<dt>{m.geoSunUp()}</dt>
		<dd>
			{edges.always === 'up'
				? m.geoSunAlways()
				: edges.always === 'down'
					? m.geoSunNever()
					: `${edges.rise === null ? '-' : clock(edges.rise)} – ${edges.set === null ? '-' : clock(edges.set)}`}
		</dd>
	</div>
	<div>
		<dt>{m.geoSunWhere()}</dt>
		<dd>
			{#if sun.elevation > 0}
				<IconArrow aria-hidden="true" style="transform: rotate({sun.azimuth}deg)" />
				{degrees(sun.azimuth)}, {m.geoSunHigh({ degrees: degrees(sun.elevation) })}
			{:else}{m.geoSunDown()}{/if}
		</dd>
	</div>
	<div>
		<dt>
			<label for="geo-height">{m.geoSunObject()}</label>
			<input
				id="geo-height"
				type="number"
				class="input input-xs"
				min="0.1"
				max="1000"
				step="any"
				bind:value={height}
			/> m
		</dt>
		<dd>
			{#if shadow !== null && height}
				<IconArrow
					aria-hidden="true"
					style="transform: rotate({shadowDirection(sun.azimuth)}deg)"
				/>
				{degrees(shadowDirection(sun.azimuth))}, {formatDistance(shadow, localeState.value)}
			{:else}-{/if}
		</dd>
	</div>
</dl>

<div class="shade">
	{#if measured && times}
		<p>
			<strong>{m.geoShade()}</strong>
			{degrees(measured.direction)}, {formatDistance(measured.length, localeState.value)}
			<button
				type="button"
				aria-label={m.geoShadeRemove()}
				title={m.geoShadeRemove()}
				onclick={() => (shade = null)}
			>
				<IconX aria-hidden="true" />
			</button>
		</p>
		{#each [[m.geoShadeByDirection(), times.direction], [m.geoShadeByLength(), times.length]] as const as [label, moments] (label)}
			<div class="fit">
				<span>{label}</span>
				{#each moments as moment (moment)}
					<button type="button" class="ghost" onclick={() => goTo(moment)}>{clock(moment)}</button>
				{:else}<em>{m.geoShadeNone()}</em>{/each}
			</div>
		{/each}
		{#if days.length}
			<div class="fit">
				<span>{m.geoShadeBoth({ year: String(year) })}</span>
				{#each days as { time: moment, error } (moment)}
					<button type="button" class="ghost" onclick={() => goTo(moment)}>
						{dayName(moment)}, {clock(moment)} <small>±{error.toFixed(1)}°</small>
					</button>
				{/each}
			</div>
		{:else if measured.ratio}
			<p class="quiet">{m.geoShadeNoDay()}</p>
		{/if}
		<p class="quiet">{m.geoShadeCare()}</p>
	{:else}
		<button type="button" class="ghost" onclick={measure}>
			<IconRuler aria-hidden="true" />{m.geoShadeMeasure()}
		</button>
		<p class="quiet">{m.geoShadeHint()}</p>
	{/if}
</div>

<style>
	.when {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.45rem;
	}
	.time {
		display: grid;
		grid-template-columns: 2.75rem 1fr 3.1rem;
		align-items: center;
		gap: 0.5rem;
	}
	.time button {
		display: grid;
		height: 2.75rem;
		place-items: center;
		border-radius: 999px;
		background: var(--accent-soft);
		color: var(--strong);
	}
	.time button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	output {
		font-size: 1.02rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		text-align: right;
	}
	[type='range'] {
		width: 100%;
		height: 2.75rem;
		background: none;
		appearance: none;
		cursor: pointer;
	}
	[type='range']::-webkit-slider-runnable-track {
		height: 0.8rem;
		border-radius: 999px;
		background: var(--track);
	}
	[type='range']::-moz-range-track {
		height: 0.8rem;
		border-radius: 999px;
		background: var(--track);
	}
	[type='range']::-webkit-slider-thumb {
		width: 1.45rem;
		height: 1.45rem;
		margin-top: -0.325rem;
		border: 3px solid #ffffff;
		border-radius: 999px;
		background: #ff8a1f;
		box-shadow: 0 1px 5px rgb(3 12 26 / 0.5);
		appearance: none;
	}
	[type='range']::-moz-range-thumb {
		width: 1.1rem;
		height: 1.1rem;
		border: 3px solid #ffffff;
		border-radius: 999px;
		background: #ff8a1f;
		box-shadow: 0 1px 5px rgb(3 12 26 / 0.5);
	}
	[type='range']:focus-visible {
		border-radius: 999px;
		outline: 2px solid var(--accent);
	}
	dl {
		display: grid;
		font-size: 0.84rem;
	}
	dl div {
		display: flex;
		min-height: 2.35rem;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem;
	}
	dl div + div {
		border-top: 1px solid var(--line);
	}
	dt {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		color: var(--muted);
	}
	dt input {
		width: 4rem;
	}
	dd {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.shade {
		display: grid;
		gap: 0.45rem;
		font-size: 0.84rem;
	}
	.shade > p:first-child {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.shade p button {
		display: grid;
		width: 2.5rem;
		height: 2.5rem;
		margin-left: auto;
		place-items: center;
	}
	.fit {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem 0.5rem;
	}
	.fit > span {
		width: 100%;
		color: var(--muted);
		font-size: 0.78rem;
	}
	.fit .ghost {
		font-variant-numeric: tabular-nums;
	}
	.fit small {
		color: var(--muted);
		font-weight: 400;
	}
</style>
