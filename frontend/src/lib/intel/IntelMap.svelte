<script lang="ts">
	/** Interactive world map for Intel: the country choropleth and region
	 * bubbles on OpenFreeMap tiles, drawn with MapLibre like the geo app.
	 * The static region list below the map carries the same data without JS. */
	import { onMount } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { loadMaplibre } from '#lib/maplibre.js';

	interface Region {
		region: string;
		sources: number;
	}
	interface Props {
		/** Regions with their source count; the map finds each one's country. */
		regions?: Region[];
		/** Called with the region code when a country bubble is clicked. */
		onSelect?: (region: string) => void;
	}
	let { regions = [], onSelect }: Props = $props();

	let container = $state<HTMLDivElement>();
	let ready = $state(false);
	let failed = $state(false);
	/** The country outlines (~230 kB) load with MapLibre, not with the page. */
	let geo = $state.raw<typeof import('./geo.js') | null>(null);
	let world = $state.raw<typeof import('./world.js').WORLD>([]);

	/** Active sources per map country, for the choropleth. */
	const heat = $derived.by(() => {
		const sources = new Map<string, number>();
		if (!geo) return [];
		for (const row of regions) {
			const shape = geo.findCountryForRegion(row.region);
			if (shape) sources.set(shape.name, (sources.get(shape.name) ?? 0) + row.sources);
		}
		return [...sources].map(([name, count]) => ({ name, sources: count }));
	});
	/** One bubble per region that has a place on the map. */
	const bubbles = $derived.by(() => {
		if (!geo) return [];
		const out: (Region & { point: [number, number] })[] = [];
		for (const row of regions) {
			const shape = geo.findCountryForRegion(row.region);
			if (shape) out.push({ ...row, point: geo.countryCentroid(shape) });
		}
		return out;
	});

	const maxHeat = $derived(Math.max(1, ...heat.map((row) => row.sources)));
	const maxBubble = $derived(Math.max(1, ...bubbles.map((row) => row.sources)));
	const heatOf = $derived(new Map(heat.map((row) => [row.name, row.sources])));

	/** World outlines as GeoJSON, one feature per country with its source count. */
	const countries = $derived({
		type: 'FeatureCollection',
		features: world.map((shape) => ({
			type: 'Feature',
			properties: { name: shape.name, sources: heatOf.get(shape.name) ?? 0 },
			geometry: { type: 'MultiPolygon', coordinates: shape.rings.map((ring) => [ring]) }
		}))
	});
	const points = $derived({
		type: 'FeatureCollection',
		features: bubbles.map((row) => ({
			type: 'Feature',
			properties: { region: row.region, sources: row.sources },
			geometry: { type: 'Point', coordinates: row.point }
		}))
	});

	onMount(() => {
		let map: { remove: () => void } | undefined;
		let disposed = false;
		Promise.all([loadMaplibre(), import('./geo.js'), import('./world.js')])
			.then(([{ Map, Popup, NavigationControl }, geoModule, worldModule]) => {
				import('maplibre-gl/dist/maplibre-gl.css');
				if (disposed || !container) return;
				geo = geoModule;
				world = worldModule.WORLD;
				// A self-contained style: no tile provider, no network - just the
				// page's own colours with our country outlines on top.
				const css = getComputedStyle(container);
				const style = {
					version: 8 as const,
					sources: {},
					layers: [
						{
							id: 'intel-background',
							type: 'background' as const,
							paint: { 'background-color': css.getPropertyValue('--bg-2').trim() || '#0a1f3d' }
						}
					]
				};
				const instance = new Map({
					container,
					style,
					center: [15, 26],
					zoom: 1.35,
					attributionControl: false
				});
				map = instance;
				instance.addControl(new NavigationControl({ showCompass: false }), 'top-right');
				instance.on('error', () => (failed = !ready));
				instance.on('load', () => {
					instance.addSource('intel-countries', { type: 'geojson', data: countries });
					instance.addLayer({
						id: 'intel-heat',
						type: 'fill',
						source: 'intel-countries',
						paint: {
							'fill-color': [
								'interpolate',
								['linear'],
								['get', 'sources'],
								0,
								'rgba(46, 197, 255, 0)',
								maxHeat,
								'rgba(46, 197, 255, 0.55)'
							],
							'fill-outline-color': 'rgba(46, 197, 255, 0.6)'
						}
					});
					instance.addLayer({
						id: 'intel-outline',
						type: 'line',
						source: 'intel-countries',
						paint: { 'line-color': 'rgba(255, 255, 255, 0.18)', 'line-width': 0.6 }
					});
					instance.addSource('intel-points', { type: 'geojson', data: points });
					instance.addLayer({
						id: 'intel-bubbles',
						type: 'circle',
						source: 'intel-points',
						paint: {
							'circle-radius': ['interpolate', ['linear'], ['get', 'sources'], 1, 5, maxBubble, 18],
							'circle-color': 'rgba(46, 197, 255, 0.45)',
							'circle-stroke-color': '#2ec5ff',
							'circle-stroke-width': 1.5
						}
					});
					const popup = new Popup({ closeButton: false, offset: 10 });
					instance.on(
						'mousemove',
						'intel-bubbles',
						(event: {
							lngLat: { lat: number; lng: number };
							features?: { properties: Record<string, unknown> }[];
						}) => {
							const feature = event.features?.[0] as
								{ properties: { region: string; sources: number } } | undefined;
							if (!feature) return;
							instance.getCanvas().style.cursor = 'pointer';
							popup
								.setLngLat(event.lngLat)
								.setText(`${feature.properties.region}: ${feature.properties.sources}`)
								.addTo(instance);
						}
					);
					instance.on('mouseleave', 'intel-bubbles', () => {
						instance.getCanvas().style.cursor = '';
						popup.remove();
					});
					instance.on(
						'click',
						'intel-bubbles',
						(event: { features?: { properties: Record<string, unknown> }[] }) => {
							const region = event.features?.[0]?.properties?.region;
							if (typeof region === 'string' && region) onSelect?.(region);
						}
					);
					ready = true;
					// What the map was handed, for quick checks in the browser.
					if (container) {
						container.dataset.source = String(points.features.length);
					}
				});
			})
			.catch(() => (failed = true));
		return () => {
			disposed = true;
			map?.remove();
		};
	});
</script>

<div class="map-shell">
	<div
		bind:this={container}
		class="map-canvas"
		data-map={ready ? 'ready' : failed ? 'failed' : 'loading'}
	></div>
	{#if !ready}
		<p class="map-hint">
			{failed ? m.intelMapFailed() : m.intelMapLoading()}
		</p>
	{/if}
	{#if ready && heat.length}
		<div class="map-legend" aria-hidden="true">
			<span class="map-legend-caption">{m.intelSources()}</span>
			<span class="map-legend-bar"></span>
			<span class="map-legend-ticks"><span>1</span><span>{maxHeat}</span></span>
		</div>
	{/if}
	{#if ready && !heat.length && !bubbles.length}
		<p class="map-empty">{m.intelMapEmpty()}</p>
	{/if}
</div>

<style>
	.map-shell {
		position: relative;
		height: min(62svh, 30rem);
		background: var(--bg-2);
	}
	.map-canvas {
		position: absolute;
		inset: 0;
	}
	.map-hint {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--muted);
		pointer-events: none;
	}
	.map-legend {
		position: absolute;
		left: 0.75rem;
		bottom: 0.75rem;
		display: grid;
		gap: 0.2rem;
		padding: 0.45rem 0.6rem;
		border-radius: 0.65rem;
		background: color-mix(in srgb, var(--bg) 78%, transparent);
		backdrop-filter: blur(6px);
		font-size: 0.65rem;
		font-weight: 700;
		color: var(--muted);
	}
	.map-legend-caption {
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.map-legend-bar {
		display: block;
		width: 8rem;
		height: 0.4rem;
		border-radius: 999px;
		background: linear-gradient(90deg, rgba(46, 197, 255, 0.08), rgba(46, 197, 255, 0.55));
	}
	.map-legend-ticks {
		display: flex;
		justify-content: space-between;
		font-variant-numeric: tabular-nums;
	}
	.map-empty {
		position: absolute;
		inset: auto 0 45%;
		text-align: center;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--muted);
		pointer-events: none;
	}
</style>
