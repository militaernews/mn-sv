<script lang="ts">
	// Svelte Components
	import Sidebar from '#lib/geo/components/Sidebar.svelte';
	import EditorModal from '#lib/geo/components/EditorModal.svelte';
	import MapContainer from '#lib/geo/components/MapContainer.svelte';
	import MapModal from '#lib/geo/components/MapModal.svelte';
	import StreetView from '#lib/geo/components/StreetView.svelte';
	import InfrastructureSearch from '#lib/geo/components/InfrastructureSearch.svelte';
	import Ruler from '#lib/geo/components/Ruler.svelte';
	import GeolocalizationPanel from '#lib/geo/components/GeolocalizationPanel.svelte';
	import LayersPanel from '#lib/geo/components/LayersPanel.svelte';
	import IconFluentMap24Regular from '~icons/lucide/map';
	import IconInfo from '~icons/lucide/info';
	import ICamera from '~icons/lucide/camera';
	import BottomSheet from '#lib/geo/components/BottomSheet.svelte';
	import type { Circle } from '#lib/geo/Circle';

	// Svelte Stores and Utilities
	import { writable, derived } from 'svelte/store';
	import { applyExportFonts, ensureExportFonts } from '#lib/exportFonts.js';
	import { createPersistentState } from '#lib/geo/utils/storeutils';
	import { defaultMapSources } from '#lib/geo/defaults';

	let isMobile = $state(false);
	let isPortrait = $state(false);
	let showInfo = $state(false);
	let mapElement = $state<HTMLDivElement | null>(null);

	$effect(() => {
		const checkViewport = () => {
			isMobile = window.innerWidth < 768;
			isPortrait = window.matchMedia('(orientation: portrait)').matches;
		};

		checkViewport();
		window.addEventListener('resize', checkViewport);

		return () => {
			window.removeEventListener('resize', checkViewport);
		};
	});

	// --- Initial State Definitions ---
	const [initialDisplayLegend, saveDisplayLegend] = createPersistentState('displayLegend', true);
	let displayLegend = $state(initialDisplayLegend);

	const [initialMapSources, saveMapSources] = createPersistentState(
		'customMapSources',
		defaultMapSources
	);
	let mapSources = $state(initialMapSources);

	const defaultMapIndex = Math.max(
		0,
		defaultMapSources.findIndex((source) => source.name === 'OpenStreetMap')
	);
	const [initialSelectedMapIndex, saveSelectedMapIndex] = createPersistentState(
		'selectedMapIndex',
		defaultMapIndex,
		String,
		Number
	);
	let selectedMapIndex = $state(initialSelectedMapIndex);

	const [initialCircles, saveCircles] = createPersistentState<Circle[]>('mapCircles', []);
	const circles = writable<Circle[]>(initialCircles);

	const [initialLegendTexts, saveLegendTexts] = createPersistentState(
		'mapLegendTexts',
		new Map<number, string>(),
		(map) => JSON.stringify(Object.fromEntries(map)),
		(json) => new Map(Object.entries(JSON.parse(json)))
	);
	const legendTexts = writable(initialLegendTexts);

	const [initialNextId, saveNextId] = createPersistentState('nextCircleId', 1, String, Number);
	let nextId = $state(initialNextId);

	// --- Reactive State ($state, $derived) ---
	let isAddingCircle = $state(false);
	let showMapModal = $state(false);
	let newMapName = $state('');
	let newMapUrl = $state('');
	let isCapturingScreenshot = $state(false);
	let editingCircle = $state<Circle | null>(null);

	// New feature states
	let useLeaflet = $state(false);
	let showStreetView = $state(false);
	let streetViewLat = $state(0);
	let streetViewLng = $state(0);
	let measureMode = $state<'distance' | 'area' | 'none'>('none');
	let measureValue = $state(0);
	let showInfraSearch = $state(false);
	let searchResults = $state<any[]>([]);
	let showStreetViewPlaces = $state(false);
	let showGeolocalization = $state(false);
	let show3D = $state(false);
	let uncheckedOnly = $state(false);
	let showLayers = $state(false);
	let geoToolTab = $state<'image-overlay' | 'sun' | 'ai'>('image-overlay');

	function openSunTool() {
		geoToolTab = 'sun';
		showGeolocalization = true;
	}

	function openAiTool() {
		geoToolTab = 'ai';
		showGeolocalization = true;
	}

	/** Drop an AI candidate on the map: a marker with its name and the map centred there.
	 * Coordinates only mean something on the geographic map, so it is switched on. */
	function locateFromAi(target: { lat: number; lng: number; place: string; confidence: number }) {
		mapLat = target.lat;
		mapLng = target.lng;
		mapZoom = Math.round(4 + target.confidence * 10);
		useLeaflet = true;
		const marker: Circle = {
			id: nextId,
			x: 0,
			y: 0,
			lat: target.lat,
			lng: target.lng,
			text: target.place,
			symbol: String(Math.round(target.confidence * 100)),
			colorIndex: 0,
			rectExpandLeft: false,
			useDottedBorder: false,
			markerMode: 'leaflet'
		};
		nextId += 1;
		circles.update((list) => [...list, marker]);
	}

	// Central map state for synchronization
	let mapLat = $state(48.8827);
	let mapLng = $state(37.9248);
	let mapZoom = $state(13);

	interface DrawShape {
		type: 'marker' | 'circle' | 'polyline' | 'polygon';
		lat?: number;
		lng?: number;
		radius?: number;
		points?: [number, number][];
		label?: string;
		color?: string;
	}
	let drawnShapes = $state<DrawShape[]>([]);

	$effect(() => {
		if (typeof window === 'undefined') return;
		const raw = new URLSearchParams(window.location.search).get('draw');
		if (!raw) return;
		try {
			const base64 = raw.replace(/-/g, '+').replace(/_/g, '/');
			const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
			const data = JSON.parse(new TextDecoder().decode(bytes)) as {
				center?: { lat: number; lng: number };
				zoom?: number;
				shapes?: DrawShape[];
			};
			drawnShapes = data.shapes ?? [];
			if (data.center) {
				mapLat = data.center.lat;
				mapLng = data.center.lng;
			}
			if (data.zoom) mapZoom = data.zoom;
		} catch (error) {
			console.error('Could not read shared drawing:', error);
		}
	});

	// Portrait (and narrow screens) keep the map full-width: menus and info open via FAB sheets.
	const useFab = $derived(isPortrait || isMobile);

	const currentMapUrl = $derived(mapSources[selectedMapIndex]?.url || '');

	const checkedSpots = $derived($circles.filter((circle) => circle.isChecked).length);
	const visibleCircles = $derived(
		uncheckedOnly ? $circles.filter((circle) => !circle.isChecked) : $circles
	);

	const usedColors = derived(circles, ($circles) => {
		return new Set($circles.map((c) => c.colorIndex));
	});

	const activeLegendEntries = derived([usedColors, legendTexts], ([$usedColors, $legendTexts]) => {
		return Array.from($legendTexts.entries()).filter(([colorIndex]) => $usedColors.has(colorIndex));
	});

	// --- Side Effects ($effect and Store Subscriptions) ---
	$effect(() => {
		saveDisplayLegend(displayLegend);
	});

	$effect(() => {
		saveMapSources(mapSources);
	});

	$effect(() => {
		saveSelectedMapIndex(selectedMapIndex);
	});

	$effect(() => {
		const unsubscribe = circles.subscribe((value) => {
			saveCircles(value);
		});
		return unsubscribe;
	});

	$effect(() => {
		const unsubscribe = legendTexts.subscribe((value) => {
			saveLegendTexts(value);
		});
		return unsubscribe;
	});

	$effect(() => {
		saveNextId(nextId);
	});

	// --- Event Handlers ---
	function toggleMeasure(mode: 'distance' | 'area' | 'none') {
		measureMode = mode;
		measureValue = 0;
	}

	function toggleChecked(circle: Circle) {
		circles.update((list) =>
			list.map((item) => (item.id === circle.id ? { ...item, isChecked: !item.isChecked } : item))
		);
	}

	async function runInfraSearch(type: string, query: string) {
		const around = `around:5000,${mapLat},${mapLng}`;
		const filter =
			type === 'power'
				? '[power=line]'
				: type === 'bridge'
					? '[bridge]'
					: type === 'tree'
						? '[natural=tree]'
						: '[barrier=fence]';
		const name = query.replace(/["\\]/g, '');
		const overpass = `[out:json][timeout:25];nwr(${around})${filter}["name"~"${name}",i];out center 30;`;
		try {
			const response = await fetch(
				`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(overpass)}`
			);
			if (!response.ok) return;
			const data = await response.json();
			const found: Circle[] = (data.elements ?? [])
				.map((element: any, index: number) => ({
					id: nextId + index,
					x: 0,
					y: 0,
					lat: element.lat ?? element.center?.lat,
					lng: element.lon ?? element.center?.lon,
					text: element.tags?.name ?? type,
					colorIndex: 0,
					rectExpandLeft: false,
					useDottedBorder: false,
					markerMode: 'leaflet' as const
				}))
				.filter(
					(circle: Circle) => typeof circle.lat === 'number' && typeof circle.lng === 'number'
				);
			if (found.length) {
				nextId += found.length;
				circles.update((list) => [...list, ...found]);
			}
		} catch (error) {
			console.error('Overpass search failed:', error);
		}
	}

	function switchMapByIndex(index: number) {
		selectedMapIndex = index;
	}

	function addCircle() {
		isAddingCircle = true;
		editingCircle = {
			id: nextId,
			x: 0,
			y: 0,
			rectExpandLeft: false,
			useDottedBorder: false,
			lat: mapLat,
			lng: mapLng,
			text: '',
			symbol: 'X',
			colorIndex: 0,
			color: '#ffcc00'
		};
		nextId++;
	}

	function removeCircle(id: number) {
		circles.update((circs) => circs.filter((c) => c.id !== id));
	}

	async function captureScreenshot() {
		if (!mapElement) return;

		isCapturingScreenshot = true;
		try {
			await ensureExportFonts();
			const { default: html2canvas } = await import('html2canvas-pro');
			const canvas = await html2canvas(mapElement, {
				backgroundColor: '#06142a',
				scale: 2,
				useCORS: true,
				allowTaint: true,
				onclone: (doc: Document) => {
					const root = doc.querySelector('[data-export-map]') as HTMLElement | null;
					if (root) root.style.borderRadius = '0';
					root?.querySelectorAll('*').forEach((el) => {
						(el as HTMLElement).style.borderRadius = '0';
					});
					applyExportFonts(root);
				}
			});

			const link = document.createElement('a');
			link.href = canvas.toDataURL('image/png');
			link.download = `map-screenshot-${Date.now()}.png`;
			link.click();
		} catch (error) {
			console.error('Screenshot failed:', error);
		} finally {
			isCapturingScreenshot = false;
		}
	}

	function saveEditor() {
		if (!editingCircle) return;

		if (isAddingCircle) {
			circles.update((circs) => [...circs, editingCircle!]);
		} else {
			circles.update((circs) =>
				circs.map((c) => (c.id === editingCircle!.id ? editingCircle! : c))
			);
		}

		const current = editingCircle!;
		const colorIndex = current.colorIndex || 0;
		legendTexts.update((map) => {
			const newMap = new Map(map);
			newMap.set(colorIndex, current.text);
			return newMap;
		});

		isAddingCircle = false;
		editingCircle = null;
	}

	function openEditor(circle: Circle) {
		editingCircle = { ...circle };
	}

	function cancelEditor() {
		editingCircle = null;
		isAddingCircle = false;
	}

	function selectColor(colorIndex: number) {
		if (editingCircle) {
			editingCircle.colorIndex = colorIndex;
		}
	}

	function handleCirclesUpdate(updatedCircles: Circle[]) {
		circles.set(updatedCircles);
	}

	function handleLocationSelect(lat: number, lng: number) {
		streetViewLat = lat;
		streetViewLng = lng;
		showStreetView = true;
	}
</script>

<svelte:head>
	<title>OSINT Geolocalization Tool</title>
</svelte:head>

<h1 class="sr-only">OSINT Geolocalization Tool</h1>

<div class="flex min-h-0 w-full flex-1 flex-col text-[var(--ink)]">
	<!-- Main Content Area -->
	<div class="flex flex-1 overflow-hidden">
		<!-- Left Sidebar -->
		<Sidebar
			{displayLegend}
			{isCapturingScreenshot}
			{mapSources}
			{selectedMapIndex}
			onAddCircle={addCircle}
			onToggleLegend={() => (displayLegend = !displayLegend)}
			onCaptureScreenshot={captureScreenshot}
			onOpenMapModal={() => (showMapModal = true)}
			onSwitchMap={switchMapByIndex}
			onRemoveCustomMap={(idx) => {}}
			onClearCirclesAndLegend={() => {}}
			isMobile={useFab}
			onToggleLayers={() => (showLayers = !showLayers)}
			isLayersActive={showLayers}
			onToggle3D={() => (show3D = !show3D)}
			is3DActive={show3D}
			onToggleUnchecked={() => (uncheckedOnly = !uncheckedOnly)}
			{uncheckedOnly}
			{checkedSpots}
			onToggleLeaflet={() => (useLeaflet = !useLeaflet)}
			isLeafletActive={useLeaflet}
			onToggleInfraSearch={() => (showInfraSearch = !showInfraSearch)}
			isInfraSearchActive={showInfraSearch}
			onToggleMeasure={toggleMeasure}
			{measureMode}
			circles={visibleCircles}
			onImportMarkers={(imported) => {
				circles.set(imported);
			}}
			onToggleGeolocalization={() => (showGeolocalization = !showGeolocalization)}
			isGeolocalizationActive={showGeolocalization}
			onOpenSunTool={openSunTool}
			isSunToolActive={showGeolocalization && geoToolTab === 'sun'}
			onOpenAiTool={openAiTool}
			isAiToolActive={showGeolocalization && geoToolTab === 'ai'}
		/>

		<!-- Map Container -->
		<div data-export-map class="relative flex flex-grow flex-col" bind:this={mapElement}>
			{#if useLeaflet}
				{#await import('#lib/geo/components/LeafletMap.svelte')}
					<div class="flex h-full items-center justify-center">
						{#if IconFluentMap24Regular}
							<IconFluentMap24Regular class="size-12 animate-pulse text-base-content/50" />
						{/if}
					</div>
				{:then { default: LeafletMap }}
					<LeafletMap
						{measureMode}
						{searchResults}
						bind:showStreetViewPlaces
						bind:lat={mapLat}
						bind:lng={mapLng}
						bind:zoom={mapZoom}
						circles={visibleCircles}
						{drawnShapes}
						onLocationSelect={handleLocationSelect}
						onMeasureUpdate={(v) => (measureValue = v)}
					/>
				{/await}
			{:else}
				<MapContainer
					{currentMapUrl}
					circles={visibleCircles}
					onCircleEdit={openEditor}
					onToggleChecked={toggleChecked}
					onCirclesUpdate={handleCirclesUpdate}
					{displayLegend}
					legendTexts={$legendTexts}
					onLegendChange={(map) => legendTexts.set(map)}
					{activeLegendEntries}
					{isMobile}
					lat={mapLat}
					lng={mapLng}
					zoom={mapZoom}
				/>
			{/if}

			{#if useFab}
				<!-- Portrait keeps the export on the map; desktop uses the left menu. -->
				<button
					type="button"
					class="g-export absolute right-4 z-[1002] {showLayers ? 'top-20' : 'top-4'}"
					onclick={captureScreenshot}
					disabled={isCapturingScreenshot}
				>
					{#if isCapturingScreenshot}
						<span class="loading loading-spinner loading-xs" aria-hidden="true"></span>
						Exporting…
					{:else}
						<ICamera class="size-4" aria-hidden="true" />
						Export PNG
					{/if}
				</button>
			{/if}

			{#if showLayers}
				<LayersPanel
					sources={mapSources}
					selectedIndex={selectedMapIndex}
					onSelect={switchMapByIndex}
					onClose={() => (showLayers = false)}
				/>
			{/if}

			{#if show3D}
				<!-- MapLibre is heavy: only load it when the 3D view opens. -->
				{#await import('#lib/geo/components/ThreeDView.svelte')}
					<div class="absolute inset-0 z-20 flex items-center justify-center bg-base-100/70">
						<span class="loading loading-lg loading-spinner text-primary"></span>
					</div>
				{:then { default: ThreeDView }}
					<ThreeDView lat={mapLat} lng={mapLng} zoom={mapZoom} onClose={() => (show3D = false)} />
				{/await}
			{/if}

			{#if showStreetView}
				<StreetView
					lat={streetViewLat}
					lng={streetViewLng}
					onClose={() => (showStreetView = false)}
				/>
			{/if}

			{#if showInfraSearch}
				<InfrastructureSearch
					onSearch={runInfraSearch}
					onResults={(results) => (searchResults = results)}
				/>
			{/if}

			{#if measureMode !== 'none'}
				<Ruler
					distance={measureValue}
					isActive={true}
					onToggle={() => (measureMode = 'none')}
					onClear={() => (measureValue = 0)}
				/>
			{/if}

			<!-- Geolocalization Panel -->
			{#if showGeolocalization}
				<GeolocalizationPanel
					{mapLat}
					{mapLng}
					{mapZoom}
					onClose={() => (showGeolocalization = false)}
					onLocate={locateFromAi}
					bind:selectedTool={geoToolTab}
				/>
			{/if}
		</div>

		<!-- Landscape keeps the info panel at the side; portrait opens it from a FAB -->
		{#if !useFab}
			<aside class="g-info" aria-labelledby="g-info-title">
				<header class="g-info-head">
					<h2 id="g-info-title" class="text-sm font-extrabold text-[var(--strong)]">Map info</h2>
				</header>
				{@render infoContent()}
			</aside>
		{/if}
	</div>
</div>

{#snippet infoContent()}
	<div class="g-info-body">
		<section class="g-info-group" aria-labelledby="g-coords-title">
			<h3 id="g-coords-title" class="g-info-label">Coordinates</h3>
			<dl class="g-coords">
				<div>
					<dt>Latitude</dt>
					<dd>{(mapLat ?? 0).toFixed(6)}</dd>
				</div>
				<div>
					<dt>Longitude</dt>
					<dd>{(mapLng ?? 0).toFixed(6)}</dd>
				</div>
				<div>
					<dt>Zoom</dt>
					<dd>{mapZoom}</dd>
				</div>
			</dl>
		</section>

		<section class="g-info-group" aria-labelledby="g-markers-title">
			<h3 id="g-markers-title" class="g-info-label">
				Markers <span class="g-info-count">{$circles.length}</span>
			</h3>
			{#if $circles.length}
				<ul class="g-marker-list">
					{#each $circles as circle (circle.id)}
						<li class="g-marker">
							<span class="g-marker-name">{circle.text || 'Unnamed'}</span>
							<span class="g-marker-coords">
								{(circle.lat ?? 0).toFixed(4)}, {(circle.lng ?? 0).toFixed(4)}
							</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="g-info-empty">No markers yet. Add one from the menu.</p>
			{/if}
		</section>

		<section class="g-info-group" aria-labelledby="g-legend-title">
			<h3 id="g-legend-title" class="g-info-label">Legend</h3>
			{#if $activeLegendEntries.length}
				<ul class="grid gap-1">
					{#each $activeLegendEntries as [colorIndex, text] (colorIndex)}
						<li class="flex items-center gap-2 text-xs">
							<span
								class="size-3.5 rounded-sm"
								style="background-color: {mapSources[selectedMapIndex]?.color || '#ffcc00'}"
								aria-hidden="true"
							></span>
							<span class="min-w-0 truncate">{text}</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="g-info-empty">Entries appear once markers use a colour.</p>
			{/if}
		</section>
	</div>
{/snippet}

{#if useFab}
	<div class="fixed right-5 bottom-5 z-[4000]">
		<button
			type="button"
			class="g-fab"
			aria-expanded={showInfo}
			aria-label="Map info"
			onclick={() => (showInfo = !showInfo)}
		>
			<IconInfo class="size-5" aria-hidden="true" />
		</button>
	</div>
	<BottomSheet bind:open={showInfo} title="Map info">
		{@render infoContent()}
	</BottomSheet>
{/if}

{#if editingCircle}
	<EditorModal
		circle={editingCircle}
		isNew={isAddingCircle}
		onCancel={cancelEditor}
		onSave={saveEditor}
		onRemove={() => removeCircle(editingCircle?.id ?? 0)}
		onColorSelect={selectColor}
	/>
{/if}

<MapModal
	showModal={showMapModal}
	mapName={newMapName}
	mapUrl={newMapUrl}
	onAddMap={() => {}}
	onClose={() => (showMapModal = false)}
	onUpdateMapName={(n) => (newMapName = n)}
	onUpdateMapUrl={(u) => (newMapUrl = u)}
/>

<style>
	.g-info {
		width: 16rem;
		flex-shrink: 0;
		overflow-y: auto;
		border-left: 1px solid var(--line);
		background: var(--card);
	}
	.g-info-head {
		position: sticky;
		top: 0;
		z-index: 1;
		border-bottom: 1px solid var(--line);
		background: var(--card);
		padding: 0.8rem 1rem;
	}
	.g-info-body {
		display: grid;
		gap: 1.1rem;
		padding: 1rem;
	}
	.g-info-group {
		display: grid;
		gap: 0.45rem;
	}
	.g-info-label {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.65rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.g-info-count {
		border-radius: 999px;
		background: var(--bg-2);
		padding: 0 0.4rem;
		font-variant-numeric: tabular-nums;
	}
	.g-coords {
		display: grid;
		gap: 0.3rem;
		font-size: 0.72rem;
	}
	.g-coords div {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.g-coords dt {
		color: var(--muted);
	}
	.g-coords dd {
		font-family: var(--font-mono, monospace);
		color: var(--strong);
	}
	.g-marker-list {
		display: grid;
		max-height: 12rem;
		gap: 0.35rem;
		overflow-y: auto;
	}
	.g-marker {
		border-radius: 0.5rem;
		background: var(--bg-2);
		padding: 0.4rem 0.5rem;
		font-size: 0.72rem;
	}
	.g-marker-name {
		display: block;
		overflow: hidden;
		font-weight: 700;
		color: var(--strong);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.g-marker-coords {
		display: block;
		font-family: var(--font-mono, monospace);
		color: var(--muted);
	}
	.g-info-empty {
		font-size: 0.72rem;
		line-height: 1.4;
		color: var(--muted);
	}
	.g-fab {
		display: grid;
		width: 3rem;
		height: 3rem;
		place-items: center;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--card);
		box-shadow: 0 12px 30px -12px rgb(0 0 0 / 0.45);
		color: var(--ink);
	}
	.g-fab:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.g-export {
		display: inline-flex;
		min-height: 2.25rem;
		align-items: center;
		gap: 0.35rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 0 0.85rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--ink);
		box-shadow: 0 10px 24px -14px rgb(0 0 0 / 0.45);
	}
	.g-export:hover:not(:disabled) {
		border-color: var(--accent);
		color: var(--accent);
	}
	.g-export:disabled {
		opacity: 0.6;
	}
</style>
