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
<div class="when grid grid-cols-2 gap-[0.45rem]">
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
<div class="time grid grid-cols-[2.75rem_1fr_3.1rem] items-center gap-2">
	<button
		type="button"
		class="grid h-11 place-items-center rounded-full bg-accent-soft text-strong focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2"
		aria-label={playing ? m.geoSunPause() : m.geoSunPlay()}
		title={playing ? m.geoSunPause() : m.geoSunPlay()}
		onclick={() => (playing = !playing)}
	>
		{#if playing}<IconPause aria-hidden="true" />{:else}<IconPlay aria-hidden="true" />{/if}
	</button>
	<input
		type="range"
		class="h-11 w-full cursor-pointer appearance-none [background:none] focus-visible:rounded-[999px] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-0 [&::-webkit-slider-runnable-track]:h-[0.8rem] [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:[background:var(--track)] [&::-moz-range-track]:h-[0.8rem] [&::-moz-range-track]:rounded-full [&::-moz-range-track]:[background:var(--track)] [&::-webkit-slider-thumb]:mt-[-0.325rem] [&::-webkit-slider-thumb]:h-[1.45rem] [&::-webkit-slider-thumb]:w-[1.45rem] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-solid [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-[#ff8a1f] [&::-webkit-slider-thumb]:shadow-[0_1px_5px_rgb(3_12_26/0.5)] [&::-moz-range-thumb]:h-[1.1rem] [&::-moz-range-thumb]:w-[1.1rem] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-solid [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-[#ff8a1f] [&::-moz-range-thumb]:shadow-[0_1px_5px_rgb(3_12_26/0.5)]"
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
	<output class="text-right text-[1.02rem] font-bold tabular-nums"
		>{clockText(Math.floor(minutes))}</output
	>
</div>
<dl class="grid text-[0.84rem]">
	<div class="flex min-h-[2.35rem] items-center justify-between gap-[0.6rem]">
		<dt class="flex items-center gap-[0.35rem] text-muted">{m.geoSunUp()}</dt>
		<dd class="flex items-center gap-[0.35rem] font-bold tabular-nums">
			{edges.always === 'up'
				? m.geoSunAlways()
				: edges.always === 'down'
					? m.geoSunNever()
					: `${edges.rise === null ? '-' : clock(edges.rise)} – ${edges.set === null ? '-' : clock(edges.set)}`}
		</dd>
	</div>
	<div class="flex min-h-[2.35rem] items-center justify-between gap-[0.6rem] border-t border-line">
		<dt class="flex items-center gap-[0.35rem] text-muted">{m.geoSunWhere()}</dt>
		<dd class="flex items-center gap-[0.35rem] font-bold tabular-nums">
			{#if sun.elevation > 0}
				<IconArrow aria-hidden="true" style="transform: rotate({sun.azimuth}deg)" />
				{degrees(sun.azimuth)}, {m.geoSunHigh({ degrees: degrees(sun.elevation) })}
			{:else}{m.geoSunDown()}{/if}
		</dd>
	</div>
	<div class="flex min-h-[2.35rem] items-center justify-between gap-[0.6rem] border-t border-line">
		<dt class="flex items-center gap-[0.35rem] text-muted">
			<label for="geo-height">{m.geoSunObject()}</label>
			<input
				id="geo-height"
				type="number"
				class="input input-xs w-16"
				min="0.1"
				max="1000"
				step="any"
				bind:value={height}
			/> m
		</dt>
		<dd class="flex items-center gap-[0.35rem] font-bold tabular-nums">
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

<div class="shade grid gap-[0.45rem] text-[0.84rem]">
	{#if measured && times}
		<p class="flex items-center gap-2">
			<strong>{m.geoShade()}</strong>
			{degrees(measured.direction)}, {formatDistance(measured.length, localeState.value)}
			<button
				type="button"
				class="ml-auto grid size-10 place-items-center"
				aria-label={m.geoShadeRemove()}
				title={m.geoShadeRemove()}
				onclick={() => (shade = null)}
			>
				<IconX aria-hidden="true" />
			</button>
		</p>
		{#each [[m.geoShadeByDirection(), times.direction], [m.geoShadeByLength(), times.length]] as const as [label, moments] (label)}
			<div class="fit flex flex-wrap items-center gap-x-2 gap-y-[0.35rem]">
				<span class="w-full text-[0.78rem] text-muted">{label}</span>
				{#each moments as moment (moment)}
					<button type="button" class="ghost tabular-nums" onclick={() => goTo(moment)}
						>{clock(moment)}</button
					>
				{:else}<em>{m.geoShadeNone()}</em>{/each}
			</div>
		{/each}
		{#if days.length}
			<div class="fit flex flex-wrap items-center gap-x-2 gap-y-[0.35rem]">
				<span class="w-full text-[0.78rem] text-muted"
					>{m.geoShadeBoth({ year: String(year) })}</span
				>
				{#each days as { time: moment, error } (moment)}
					<button type="button" class="ghost tabular-nums" onclick={() => goTo(moment)}>
						{dayName(moment)}, {clock(moment)}
						<small class="font-normal text-muted">±{error.toFixed(1)}°</small>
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
