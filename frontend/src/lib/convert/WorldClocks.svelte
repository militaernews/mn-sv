<script lang="ts">
	/** One moment in eight cities, each on the bar of its own day with real sunrise and sunset. */
	import { localeState } from '../locale.svelte.js';
	import { m } from '../paraglide/messages.js';
	import { CITIES, offsetAt, offsetText, type CityId } from './cities.js';
	import { lightOf, lightOfDay, sunAt, type Light } from './sun.js';

	let { ms }: { ms: number } = $props();

	const names: Record<CityId, () => string> = {
		washington: m.convCityWashington,
		london: m.convCityLondon,
		berlin: m.convCityBerlin,
		kyiv: m.convCityKyiv,
		moscow: m.convCityMoscow,
		tehran: m.convCityTehran,
		beijing: m.convCityBeijing,
		tokyo: m.convCityTokyo
	};
	const lights: Record<Light, () => string> = {
		day: m.convDay,
		dusk: m.convDusk,
		night: m.convNight
	};
	const DAY = 86_400_000;

	/** The clocks show minutes, so they only change once a minute. */
	const minute = $derived(Math.floor(ms / 60_000) * 60_000);
	const rows = $derived(
		CITIES.map((city) => {
			const offset = offsetAt(minute, city.zones);
			const wall = minute + offset * 60_000;
			const start = Math.floor(wall / DAY) * DAY;
			const clock = new Date(wall).toISOString().slice(-13, -8);
			const weekday = new Intl.DateTimeFormat(localeState.value, {
				weekday: 'short',
				timeZone: 'UTC'
			}).format(wall);
			return {
				id: city.id,
				share: (wall - start) / DAY,
				clock,
				weekday,
				zone: offsetText(offset),
				light: lightOf(sunAt(minute, city).height),
				spans: lightOfDay(start - offset * 60_000, city)
			};
		})
	);
</script>

<ul class="grid gap-[0.6rem]">
	{#each rows as row (row.id)}
		<li
			class="grid grid-cols-[5.4rem_minmax(0,1fr)_3rem] items-center gap-[0.6rem] min-[40rem]:grid-cols-[6.25rem_minmax(0,1fr)_3.1rem] min-[40rem]:gap-3"
		>
			<span class="min-w-0 text-[0.9rem] leading-[1.2] font-bold text-strong">
				{names[row.id]()}
				<small class="block text-xs font-semibold text-muted">{row.zone}</small>
			</span>
			<span
				class="relative h-[1.1rem] rounded-full bg-[var(--night)] [--sun:#ffd166] [--night:color-mix(in_srgb,var(--strong)_22%,var(--bg-2))]"
				aria-hidden="true"
			>
				{#each row.spans as span (span.from)}
					<span
						class={[
							'absolute inset-y-0 first:rounded-s-full',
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
				<span
					class="absolute [inset-block:-0.3rem] ml-[-1.5px] w-[3px] rounded-full bg-strong shadow-[0_0_0_2px_var(--card)] transition-[left] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
					style:left="{row.share * 100}%"
				></span>
			</span>
			<span class="text-right leading-[1.2] tabular-nums">
				<strong class="text-base text-strong">{row.clock}</strong>
				<small class="block text-xs font-semibold text-muted"
					>{row.weekday}<span class="sr-only">, {lights[row.light]()}</span></small
				>
			</span>
		</li>
	{/each}
</ul>
