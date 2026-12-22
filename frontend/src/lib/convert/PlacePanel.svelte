<script lang="ts">
	/** A place in every notation, on a map, with the way to a second one or its sun and shadow. */
	import IconOpen from '~icons/lucide/external-link';
	import IconSwap from '~icons/lucide/arrow-left-right';
	import { bearingDeg, compassPoint, distanceKm, toDdm, toDms } from '../coords.js';
	import { localeState } from '../locale.svelte.js';
	import { m } from '../paraglide/messages.js';
	import Answer from './Answer.svelte';
	import CompareField from './CompareField.svelte';
	import PlaceMap from './PlaceMap.svelte';
	import ResultRows from './ResultRows.svelte';
	import SunDial from './SunDial.svelte';
	import { toMgrs } from './mgrs.js';
	import { readPlace } from './recognise.js';

	let {
		text = $bindable(),
		other = $bindable(),
		at = $bindable(),
		now
	}: {
		text: string;
		other: string;
		/** The moment for the shadows, in UTC. */
		at: string;
		now: number;
	} = $props();

	const from = $derived(readPlace(text));
	const to = $derived(readPlace(other));
	const decimal = $derived(from ? `${from.lat.toFixed(5)}, ${from.lon.toFixed(5)}` : '');
	const rows = $derived.by(() => {
		if (!from) return [];
		const { lat, lon } = from;
		const grid = toMgrs(from);
		return [
			{ id: 'decimal', label: m.convDecimal(), value: decimal },
			{ id: 'dms', label: m.convDms(), value: `${toDms(lat, 'lat')} ${toDms(lon, 'lon')}` },
			{ id: 'ddm', label: m.convDdm(), value: `${toDdm(lat, 'lat')} ${toDdm(lon, 'lon')}` },
			...(grid ? [{ id: 'grid', label: m.convGrid(), value: grid }] : [])
		];
	});
	const maps = $derived.by(() => {
		if (!from) return [];
		const [lat, lon] = [from.lat.toFixed(5), from.lon.toFixed(5)];
		return [
			{
				label: 'OpenStreetMap',
				href: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`
			},
			{ label: 'Google Maps', href: `https://www.google.com/maps?q=${lat},${lon}` },
			{ label: 'Google Earth', href: `https://earth.google.com/web/@${lat},${lon},0a,1500d,35y` },
			{
				label: 'Copernicus',
				href: `https://browser.dataspace.copernicus.eu/?zoom=14&lat=${lat}&lng=${lon}`
			}
		];
	});

	const km = $derived(from && to ? distanceKm(from, to) : 0);
	const bearing = $derived(from && to ? bearingDeg(from, to) : 0);
	const amount = (value: number) =>
		new Intl.NumberFormat(localeState.value, {
			minimumFractionDigits: 1,
			maximumFractionDigits: 1
		}).format(value);
	const ways = $derived([
		{ id: 'nm', label: m.convNm(), value: `${amount(km / 1.852)} nm` },
		{ id: 'mi', label: m.convMi(), value: `${amount(km / 1.609344)} mi` },
		{
			id: 'bearing',
			label: m.convBearing(),
			value: `${bearing.toFixed(0)}° ${compassPoint(bearing, localeState.value)}`
		}
	]);
	/** Both numbers the other way round, when that is a place too. */
	const flipped = $derived(from && Math.abs(from.lon) <= 90 ? `${from.lon}, ${from.lat}` : null);
</script>

{#if from}
	<Answer big={decimal} />
	<PlaceMap {from} {to} />
	<ResultRows {rows} />
	<div class="links">
		<span>{m.convOpenIn()}</span>
		{#each maps as map (map.label)}
			<a href={map.href} target="_blank" rel="noopener noreferrer">
				{map.label}
				<IconOpen class="size-3.5" aria-hidden="true" />
			</a>
		{/each}
		{#if flipped}
			<button type="button" onclick={() => (text = flipped)}>
				<IconSwap class="size-3.5" aria-hidden="true" />
				{m.convFlip()}
			</button>
		{/if}
	</div>
	<CompareField
		bind:value={other}
		label={m.convComparePlace()}
		readable={to !== null}
		onswap={() => ([text, other] = [other, text])}
	>
		<div class="grid gap-4">
			<Answer
				big="{amount(km)} km"
				note="{m.convBearing()}: {bearing.toFixed(0)}° {compassPoint(bearing, localeState.value)}"
			>
				{#snippet aside()}
					<svg class="compass" viewBox="0 0 36 36" aria-hidden="true">
						<circle cx="18" cy="18" r="16.5" />
						<path d="M18 4 L22.5 21 L18 17.5 L13.5 21 Z" style:transform="rotate({bearing}deg)" />
					</svg>
				{/snippet}
			</Answer>
			<ResultRows rows={ways} />
		</div>
	</CompareField>
	<SunDial place={from} {now} bind:at />
{/if}

<style>
	.links {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}
	.links > span {
		margin-right: 0.25rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--muted);
	}
	.links a,
	.links button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.links a:hover,
	.links button:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.compass {
		width: 3.5rem;
		flex: none;
	}
	.compass circle {
		fill: var(--bg-2);
		stroke: var(--line);
		stroke-width: 1.5;
	}
	.compass path {
		fill: var(--accent);
		transform-origin: 18px 18px;
		transition: transform 420ms cubic-bezier(0.2, 1.4, 0.3, 1);
	}
	@media (prefers-reduced-motion: reduce) {
		.compass path {
			transition: none;
		}
	}
</style>
