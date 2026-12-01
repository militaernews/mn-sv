<script lang="ts">
	import IconRadio from '~icons/lucide/radio';
	import IconFlame from '~icons/lucide/flame';
	import IconPlane from '~icons/lucide/plane';
	import IconShip from '~icons/lucide/ship';
	import IconFactory from '~icons/lucide/factory';
	import IconExternal from '~icons/lucide/external-link';
	import IconX from '~icons/lucide/x';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconDatabase from '~icons/lucide/database';
	import type { FireData, FlightData, VesselData } from '#lib/geo/services/dataSourceService';
	import { fetchAllDataSources } from '#lib/geo/services/dataSourceService';
	import { ATTRIBUTIONS } from '#lib/attributions.js';

	interface Props {
		lat: number;
		lng: number;
		zoom: number;
		onDataLoaded?: (data: {
			fires: FireData[];
			flights: FlightData[];
			vessels: VesselData[];
		}) => void;
	}

	let { lat, lng, zoom, onDataLoaded }: Props = $props();

	let isLoading = $state(false);
	let showPanel = $state(false);
	let includeFires = $state(false);
	let includeFlights = $state(false);
	let includeVessels = $state(false);
	let includeInfrastructure = $state(false);
	let nasaApiKey = $state('');
	let fireCount = $state(0);
	let flightCount = $state(0);
	let vesselCount = $state(0);
	let infrastructureCount = $state(0);

	const linkedSources = ATTRIBUTIONS.filter((item) => !item.integrated);

	async function loadData() {
		isLoading = true;
		try {
			const latDiff = 180 / Math.pow(2, zoom);
			const lngDiff = 360 / Math.pow(2, zoom);
			const bounds = {
				north: lat + latDiff,
				south: lat - latDiff,
				east: lng + lngDiff,
				west: lng - lngDiff
			};

			const data = await fetchAllDataSources(bounds, {
				nasaApiKey: includeFires ? nasaApiKey : undefined,
				includeFires,
				includeFlights,
				includeVessels,
				includeInfrastructure
			});

			fireCount = data.fires.length;
			flightCount = data.flights.length;
			vesselCount = data.vessels.length;
			infrastructureCount = data.infrastructure.length;

			if (onDataLoaded) onDataLoaded(data);
		} catch (error) {
			console.error('Could not load external data:', error);
		} finally {
			isLoading = false;
		}
	}
</script>

<div class="absolute top-4 right-4 z-[400]">
	<button class="btn shadow-lg btn-primary btn-sm" onclick={() => (showPanel = !showPanel)}>
		{#if showPanel}<IconX class="size-4" />{:else}<IconRadio class="size-4" />{/if}
		Data sources
	</button>

	{#if showPanel}
		<div
			class="absolute top-12 right-0 max-h-[70vh] w-80 overflow-y-auto rounded-lg border border-base-300 bg-base-100 p-4 shadow-xl"
		>
			<h3 class="mb-3 text-lg font-bold">External data sources</h3>

			<label class="mb-3 flex items-center gap-2">
				<input type="checkbox" bind:checked={includeFires} class="checkbox checkbox-sm" />
				<span class="flex items-center gap-2 text-sm"
					><IconFlame class="size-4" /> NASA fires (FIRMS / EONET)</span
				>
			</label>
			{#if includeFires}
				<input
					type="password"
					placeholder="NASA API key (optional)"
					bind:value={nasaApiKey}
					class="input-bordered input mb-1 w-full input-sm"
				/>
				<p class="mb-3 text-[10px] opacity-50">Without a key, NASA EONET is used.</p>
			{/if}

			<label class="mb-3 flex items-center gap-2">
				<input type="checkbox" bind:checked={includeFlights} class="checkbox checkbox-sm" />
				<span class="flex items-center gap-2 text-sm"
					><IconPlane class="size-4" /> Flights (adsb.lol)</span
				>
			</label>

			<label class="mb-3 flex items-center gap-2">
				<input type="checkbox" bind:checked={includeVessels} class="checkbox checkbox-sm" />
				<span class="flex items-center gap-2 text-sm"><IconShip class="size-4" /> Vessels</span>
			</label>

			<label class="mb-4 flex items-center gap-2">
				<input type="checkbox" bind:checked={includeInfrastructure} class="checkbox checkbox-sm" />
				<span class="flex items-center gap-2 text-sm"
					><IconFactory class="size-4" /> OSM infrastructure</span
				>
			</label>

			<button
				class="btn mb-3 w-full btn-sm btn-success"
				onclick={loadData}
				disabled={isLoading ||
					(!includeFires && !includeFlights && !includeVessels && !includeInfrastructure)}
			>
				{isLoading ? 'Loading…' : 'Load data'}
			</button>

			{#if fireCount || flightCount || vesselCount || infrastructureCount}
				<div class="space-y-1 rounded bg-base-200 p-2 text-xs">
					{#if fireCount}<p>Fires: {fireCount}</p>{/if}
					{#if flightCount}<p>Flights: {flightCount}</p>{/if}
					{#if vesselCount}<p>Vessels: {vesselCount}</p>{/if}
					{#if infrastructureCount}<p>Infrastructure: {infrastructureCount}</p>{/if}
				</div>
			{/if}

			<div class="mt-4 border-t border-base-300 pt-3">
				<h4 class="mb-2 flex items-center gap-2 text-xs font-bold uppercase opacity-70">
					<IconDatabase class="size-4" /> More linked datasets
				</h4>
				<ul class="space-y-2">
					{#each linkedSources as source}
						<li>
							<a
								href={source.url}
								target="_blank"
								rel="noopener noreferrer"
								class="flex items-start gap-1 text-xs text-primary hover:underline"
							>
								<IconExternal class="mt-0.5 size-3 shrink-0" aria-hidden="true" />
								<span>{source.name} — {source.license}</span>
							</a>
						</li>
					{/each}
				</ul>
				<a
					href="/about/licenses"
					class="mt-3 block text-xs font-semibold text-primary hover:underline"
				>
					All attributions and licences <IconArrowRight class="inline size-3" aria-hidden="true" />
				</a>
			</div>
		</div>
	{/if}
</div>

<style>
	:global(.checkbox-sm) {
		width: 1rem;
		height: 1rem;
	}
</style>
