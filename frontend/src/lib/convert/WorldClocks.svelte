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

<ul>
	{#each rows as row (row.id)}
		<li>
			<span class="city">
				{names[row.id]()}
				<small>{row.zone}</small>
			</span>
			<span class="bar" aria-hidden="true">
				{#each row.spans as span (span.from)}
					<span
						class={span.light}
						style:left="{span.from * 100}%"
						style:width="{(span.to - span.from) * 100}%"
					></span>
				{/each}
				<span class="needle" style:left="{row.share * 100}%"></span>
			</span>
			<span class="clock">
				<strong>{row.clock}</strong>
				<small>{row.weekday}<span class="sr-only">, {lights[row.light]()}</span></small>
			</span>
		</li>
	{/each}
</ul>

<style>
	ul {
		display: grid;
		gap: 0.6rem;
	}
	li {
		display: grid;
		grid-template-columns: 5.4rem minmax(0, 1fr) 3rem;
		align-items: center;
		gap: 0.6rem;
	}
	@media (min-width: 40rem) {
		li {
			grid-template-columns: 6.25rem minmax(0, 1fr) 3.1rem;
			gap: 0.75rem;
		}
	}
	.city {
		min-width: 0;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.2;
		color: var(--strong);
	}
	small {
		display: block;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--muted);
	}
	.clock {
		text-align: right;
		line-height: 1.2;
		font-variant-numeric: tabular-nums;
	}
	strong {
		font-size: 1rem;
		color: var(--strong);
	}
	.bar {
		--sun: #ffd166;
		--night: color-mix(in srgb, var(--strong) 22%, var(--bg-2));
		position: relative;
		height: 1.1rem;
		border-radius: 999px;
		background: var(--night);
	}
	.bar > span {
		position: absolute;
		inset-block: 0;
	}
	/* The sun is yellow in both themes, so it does not follow the text colours. */
	.day {
		background: var(--sun);
	}
	.dusk {
		background: color-mix(in srgb, var(--sun) 45%, var(--night));
	}
	.bar > :first-child {
		border-start-start-radius: 999px;
		border-end-start-radius: 999px;
	}
	.bar > .needle {
		inset-block: -0.3rem;
		width: 3px;
		margin-left: -1.5px;
		border-radius: 999px;
		background: var(--strong);
		box-shadow: 0 0 0 2px var(--card);
		transition: left 500ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	@media (prefers-reduced-motion: reduce) {
		.bar > .needle {
			transition: none;
		}
	}
</style>
