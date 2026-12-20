<script lang="ts">
	import FluentEmojiFloppyDisk from '~icons/lucide/save';
	import FluentEmojiRoundPushpin from '~icons/lucide/map-pin';
	import FluentEmojiWastebasket from '~icons/lucide/trash';
	import FluentEmojiEye from '~icons/lucide/eye';
	import FluentEmojiPlus from '~icons/lucide/plus';
	import FluentEmojiCrossMark from '~icons/lucide/x';
	import FluentEmojiMap from '~icons/lucide/map';
	import FluentEmojiMagnifyingGlass from '~icons/lucide/search';
	import FluentEmojiStraightRuler from '~icons/lucide/ruler';
	import FluentEmojiTriangularRuler from '~icons/lucide/triangle';
	import FluentEmojiSun from '~icons/lucide/sun';
	import CrosshairsIcon from '~icons/lucide/crosshair';
	import IconLayers from '~icons/lucide/layers';
	import IconCamera from '~icons/lucide/camera';
	import IconSliders from '~icons/lucide/sliders-horizontal';
	import IconBox from '~icons/lucide/box';
	import IconCircleCheck from '~icons/lucide/circle-check';
	import IconSparkles from '~icons/lucide/sparkles';
	import IconChevronDown from '~icons/lucide/chevron-down';
	import IconCheck from '~icons/lucide/check';
	import BottomSheet from '#lib/geo/components/BottomSheet.svelte';
	import type { MapSource } from '#lib/geo/MapSource';

	const {
		displayLegend,
		isCapturingScreenshot,
		mapSources,
		selectedMapIndex,
		onAddCircle,
		onToggleLegend,
		onCaptureScreenshot,
		onOpenMapModal,
		onSwitchMap,
		onRemoveCustomMap,
		onClearCirclesAndLegend,
		isMobile,
		onToggleLeaflet,
		isLeafletActive,
		onToggleInfraSearch,
		isInfraSearchActive,
		onToggleMeasure,
		measureMode,
		onImportMarkers,
		circles,
		onToggleGeolocalization,
		isGeolocalizationActive,
		onOpenSunTool,
		isSunToolActive,
		onOpenAiTool,
		isAiToolActive,
		onToggleLayers,
		isLayersActive,
		onToggle3D,
		is3DActive,
		onToggleUnchecked,
		uncheckedOnly,
		checkedSpots
	}: {
		displayLegend: boolean;
		isCapturingScreenshot: boolean;
		mapSources: MapSource[];
		selectedMapIndex: number;
		onAddCircle: () => void;
		onToggleLegend: () => void;
		onCaptureScreenshot: () => Promise<void>;
		onOpenMapModal: () => void;
		onSwitchMap: (index: number) => void;
		onRemoveCustomMap: (index: number) => void;
		onClearCirclesAndLegend: () => void;
		isMobile: boolean;
		onToggleLeaflet: () => void;
		isLeafletActive: boolean;
		onToggleInfraSearch: () => void;
		isInfraSearchActive: boolean;
		onToggleMeasure: (mode: 'distance' | 'area' | 'none') => void;
		measureMode: 'distance' | 'area' | 'none';
		onImportMarkers: (markers: any[]) => void;
		circles: any[];
		onToggleGeolocalization: () => void;
		isGeolocalizationActive: boolean;
		onOpenSunTool: () => void;
		isSunToolActive: boolean;
		onOpenAiTool: () => void;
		isAiToolActive: boolean;
		onToggleLayers: () => void;
		isLayersActive: boolean;
		onToggle3D: () => void;
		is3DActive: boolean;
		onToggleUnchecked: () => void;
		uncheckedOnly: boolean;
		checkedSpots: number;
	} = $props();

	let showMobilePanel = $state(false);

	const handleActionClick = (callback: () => void | Promise<void>) => {
		return async () => {
			await callback();
			if (isMobile) {
				showMobilePanel = false;
			}
		};
	};

	const handleMapSwitch = (index: number) => {
		onSwitchMap(index);
		if (isMobile) {
			showMobilePanel = false;
		}
	};

	/** Map sources grouped by their category, in the order they were defined. */
	const groupedMaps = $derived.by(() => {
		const groups: Record<string, { name: string; index: number; isCustom: boolean }[]> = {};
		mapSources.forEach((source, index) => {
			const category = source.category || 'Other';
			if (!groups[category]) groups[category] = [];
			groups[category].push({ name: source.name, index, isCustom: source.isCustom });
		});
		return groups;
	});

	/** The tool switches, shared by the desktop sidebar and the mobile sheet. */
	const tools = $derived.by(() => [
		{ key: 'marker', icon: FluentEmojiRoundPushpin, label: 'Marker', on: false, run: onAddCircle },
		{
			key: 'legend',
			icon: FluentEmojiEye,
			label: 'Legend',
			on: displayLegend,
			run: onToggleLegend
		},
		{
			key: 'leaflet',
			icon: FluentEmojiMap,
			label: 'Leaflet',
			on: isLeafletActive,
			run: onToggleLeaflet
		},
		{
			key: 'search',
			icon: FluentEmojiMagnifyingGlass,
			label: 'Infrastructure',
			on: isInfraSearchActive,
			run: onToggleInfraSearch
		},
		{ key: 'sun', icon: FluentEmojiSun, label: 'Sun', on: isSunToolActive, run: onOpenSunTool },
		{ key: 'ai', icon: IconSparkles, label: 'AI geolocate', on: isAiToolActive, run: onOpenAiTool },
		{
			key: 'geo',
			icon: CrosshairsIcon,
			label: 'Geolocate',
			on: isGeolocalizationActive,
			run: onToggleGeolocalization
		},
		{ key: 'layers', icon: IconLayers, label: 'Layers', on: isLayersActive, run: onToggleLayers },
		{ key: '3d', icon: IconBox, label: '3D buildings', on: is3DActive, run: onToggle3D },
		{
			key: 'unchecked',
			icon: IconCircleCheck,
			label: 'Unchecked only',
			on: uncheckedOnly,
			run: onToggleUnchecked
		}
	]);
</script>

{#snippet toolsGrid(sheet: boolean)}
	<div class="g-grid" class:g-grid-sheet={sheet}>
		{#each tools as tool (tool.key)}
			<button
				type="button"
				class="g-tool"
				class:is-on={tool.on}
				aria-pressed={tool.on}
				onclick={sheet ? handleActionClick(tool.run) : tool.run}
			>
				<tool.icon class="size-4 shrink-0" aria-hidden="true" />
				<span class="truncate">{tool.label}</span>
				{#if tool.key === 'unchecked' && checkedSpots > 0}
					<span class="g-tool-count">{checkedSpots}</span>
				{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet mapList(sheet: boolean)}
	<div class="g-maps">
		{#each Object.entries(groupedMaps) as [category, maps] (category)}
			<details class="g-maps-group group" open>
				<summary class="g-maps-summary">
					<span class="truncate">{category}</span>
					<span class="g-maps-count">{maps.length}</span>
					<IconChevronDown
						class="ml-auto size-3.5 transition-transform group-open:rotate-180"
						aria-hidden="true"
					/>
				</summary>
				<ul class="g-maps-list">
					{#each maps as map (map.index)}
						<li class="flex items-center gap-1">
							<button
								type="button"
								class="g-map-item"
								class:is-on={selectedMapIndex === map.index && !isLeafletActive}
								aria-pressed={selectedMapIndex === map.index && !isLeafletActive}
								onclick={() => (sheet ? handleMapSwitch(map.index) : onSwitchMap(map.index))}
							>
								{#if selectedMapIndex === map.index && !isLeafletActive}
									<IconCheck class="size-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
								{:else}
									<span class="g-map-dot" aria-hidden="true"></span>
								{/if}
								<span class="truncate">{map.name}</span>
							</button>
							{#if map.isCustom}
								<button
									type="button"
									class="g-icon-button text-[var(--muted)] hover:text-[var(--color-error,#e5484d)]"
									aria-label="Remove {map.name}"
									onclick={(e) => {
										e.stopPropagation();
										onRemoveCustomMap(map.index);
									}}
								>
									<FluentEmojiCrossMark class="size-3.5" aria-hidden="true" />
								</button>
							{/if}
						</li>
					{/each}
				</ul>
			</details>
		{/each}
	</div>
{/snippet}

{#if !isMobile}
	<aside class="g-side" aria-labelledby="g-controls-title">
		<header class="g-head">
			<span class="g-head-icon"><IconSliders class="size-4" aria-hidden="true" /></span>
			<div class="min-w-0">
				<h2 id="g-controls-title" class="g-title">Controls</h2>
				<p class="g-subtitle">Tools, data and map sources</p>
			</div>
		</header>

		<div class="g-body">
			<section class="g-group" aria-labelledby="g-tools-title">
				<h3 id="g-tools-title" class="g-label">Tools</h3>
				{@render toolsGrid(false)}
			</section>

			<section class="g-group" aria-labelledby="g-measure-title">
				<h3 id="g-measure-title" class="g-label">Measure</h3>
				<div class="g-seg" role="group" aria-labelledby="g-measure-title">
					<button
						type="button"
						class="g-seg-item"
						class:is-on={measureMode === 'distance'}
						aria-pressed={measureMode === 'distance'}
						onclick={() => onToggleMeasure(measureMode === 'distance' ? 'none' : 'distance')}
					>
						<FluentEmojiStraightRuler class="size-4" aria-hidden="true" /> Distance
					</button>
					<button
						type="button"
						class="g-seg-item"
						class:is-on={measureMode === 'area'}
						aria-pressed={measureMode === 'area'}
						onclick={() => onToggleMeasure(measureMode === 'area' ? 'none' : 'area')}
					>
						<FluentEmojiTriangularRuler class="size-4" aria-hidden="true" /> Area
					</button>
				</div>
			</section>

			<section class="g-group" aria-labelledby="g-data-title">
				<h3 id="g-data-title" class="g-label">Data</h3>
				<div class="g-grid">
					<button
						type="button"
						class="g-tool"
						onclick={() => {
							const data = JSON.stringify(circles);
							const blob = new Blob([data], { type: 'application/json' });
							const url = URL.createObjectURL(blob);
							const a = document.createElement('a');
							a.href = url;
							a.download = 'markers.json';
							a.click();
							URL.revokeObjectURL(url);
						}}
					>
						<FluentEmojiFloppyDisk class="size-4 shrink-0" aria-hidden="true" />
						<span class="truncate">Export markers</span>
					</button>
					<button
						type="button"
						class="g-tool"
						onclick={() => {
							const input = document.createElement('input');
							input.type = 'file';
							input.accept = '.json';
							input.onchange = (e) => {
								const file = (e.target as HTMLInputElement).files?.[0];
								if (file) {
									const reader = new FileReader();
									reader.onload = (e) => {
										const content = e.target?.result as string;
										try {
											onImportMarkers(JSON.parse(content));
										} catch (err) {
											console.error('Import failed', err);
										}
									};
									reader.readAsText(file);
								}
							};
							input.click();
						}}
					>
						<FluentEmojiPlus class="size-4 shrink-0" aria-hidden="true" />
						<span class="truncate">Import markers</span>
					</button>
				</div>
			</section>

			<section class="g-group" aria-labelledby="g-maps-title">
				<div class="flex items-center justify-between gap-2">
					<h3 id="g-maps-title" class="g-label">Map source</h3>
					<button type="button" class="g-link" onclick={onOpenMapModal}>
						<FluentEmojiPlus class="size-3.5" aria-hidden="true" /> Add
					</button>
				</div>
				{@render mapList(false)}
			</section>
		</div>

		<footer class="g-foot">
			<button
				type="button"
				class="g-primary"
				onclick={onCaptureScreenshot}
				disabled={isCapturingScreenshot}
			>
				{#if isCapturingScreenshot}
					<span class="loading loading-xs loading-spinner" aria-hidden="true"></span>
					Exporting…
				{:else}
					<IconCamera class="size-4" aria-hidden="true" />
					Export PNG
				{/if}
			</button>
			<button type="button" class="g-danger" onclick={onClearCirclesAndLegend}>
				<FluentEmojiWastebasket class="size-4" aria-hidden="true" />
				Clear all
			</button>
		</footer>
	</aside>
{:else}
	<!-- Mobile: FAB that opens a bottom sheet with the same controls -->
	<div class="fixed bottom-5 left-5 z-[4000]">
		<button
			type="button"
			class="g-fab"
			aria-expanded={showMobilePanel}
			aria-label={showMobilePanel ? 'Close menu' : 'Open menu'}
			onclick={() => (showMobilePanel = !showMobilePanel)}
		>
			<span class="g-fab-icon" class:is-open={showMobilePanel}>
				<FluentEmojiPlus class="size-5" aria-hidden="true" />
			</span>
		</button>
	</div>

	<BottomSheet bind:open={showMobilePanel} title="Menu">
		<div class="g-sheet">
			<section class="g-group" aria-labelledby="g-sheet-tools">
				<h3 id="g-sheet-tools" class="g-label">Tools</h3>
				{@render toolsGrid(true)}
			</section>

			<section class="g-group" aria-labelledby="g-sheet-maps">
				<div class="flex items-center justify-between gap-2">
					<h3 id="g-sheet-maps" class="g-label">Map source</h3>
					<button type="button" class="g-link" onclick={handleActionClick(onOpenMapModal)}>
						<FluentEmojiPlus class="size-3.5" aria-hidden="true" /> Add
					</button>
				</div>
				{@render mapList(true)}
			</section>

			<div class="g-sheet-actions">
				<button
					type="button"
					class="g-primary"
					onclick={handleActionClick(onCaptureScreenshot)}
					disabled={isCapturingScreenshot}
				>
					{#if isCapturingScreenshot}
						<span class="loading loading-xs loading-spinner" aria-hidden="true"></span>
						Exporting…
					{:else}
						<FluentEmojiFloppyDisk class="size-4" aria-hidden="true" />
						Export PNG
					{/if}
				</button>
				<button type="button" class="g-danger" onclick={handleActionClick(onClearCirclesAndLegend)}>
					<FluentEmojiWastebasket class="size-4" aria-hidden="true" />
					Clear
				</button>
			</div>
		</div>
	</BottomSheet>
{/if}

<style>
	.g-side {
		display: flex;
		height: 100%;
		width: 18rem;
		flex-shrink: 0;
		flex-direction: column;
		border-right: 1px solid var(--line);
		background: var(--card);
	}
	.g-head {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		border-bottom: 1px solid var(--line);
		padding: 0.8rem 1rem;
	}
	.g-head-icon {
		display: grid;
		width: 2rem;
		height: 2rem;
		flex-shrink: 0;
		place-items: center;
		border-radius: 0.6rem;
		background: var(--accent-soft);
		color: var(--accent);
	}
	.g-title {
		font-size: 0.9rem;
		font-weight: 800;
		color: var(--strong);
	}
	.g-subtitle {
		font-size: 0.7rem;
		color: var(--muted);
	}
	.g-body {
		display: grid;
		align-content: start;
		gap: 1.1rem;
		flex: 1;
		overflow-y: auto;
		padding: 1rem;
	}
	.g-group {
		display: grid;
		gap: 0.5rem;
	}
	.g-label {
		font-size: 0.65rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.g-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.35rem;
	}
	.g-grid-sheet {
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.5rem;
	}
	.g-tool {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		border: 1px solid var(--line);
		border-radius: 0.6rem;
		padding: 0.45rem 0.5rem;
		font-size: 0.72rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			color 150ms ease;
	}
	.g-grid-sheet .g-tool {
		flex-direction: column;
		justify-content: center;
		gap: 0.3rem;
		min-height: 4rem;
		padding: 0.5rem 0.25rem;
		text-align: center;
	}
	.g-tool:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.g-tool.is-on {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.g-tool-count {
		margin-left: auto;
		border-radius: 999px;
		background: var(--card);
		padding: 0 0.35rem;
		font-size: 0.65rem;
		font-variant-numeric: tabular-nums;
	}
	.g-seg {
		display: flex;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.15rem;
	}
	.g-seg-item {
		display: inline-flex;
		min-height: 2rem;
		flex: 1;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		border-radius: 999px;
		font-size: 0.72rem;
		font-weight: 700;
		color: var(--muted);
	}
	.g-seg-item.is-on {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.g-link {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		font-size: 0.72rem;
		font-weight: 700;
		color: var(--accent);
	}
	.g-link:hover {
		text-decoration: underline;
	}
	.g-maps {
		display: grid;
		gap: 0.35rem;
	}
	.g-maps-group {
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 0.65rem;
	}
	.g-maps-summary {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		cursor: pointer;
		list-style: none;
		padding: 0.45rem 0.6rem;
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
		background: var(--bg-2);
	}
	.g-maps-summary::-webkit-details-marker {
		display: none;
	}
	.g-maps-count {
		border-radius: 999px;
		background: var(--card);
		padding: 0 0.35rem;
		font-size: 0.62rem;
		font-variant-numeric: tabular-nums;
	}
	.g-maps-list {
		display: grid;
		gap: 0.1rem;
		padding: 0.25rem;
	}
	.g-map-item {
		display: flex;
		min-width: 0;
		flex: 1;
		align-items: center;
		gap: 0.4rem;
		border-radius: 0.45rem;
		padding: 0.3rem 0.4rem;
		text-align: left;
		font-size: 0.75rem;
		color: var(--ink);
	}
	.g-map-item:hover {
		background: var(--bg-2);
	}
	.g-map-item.is-on {
		background: var(--accent-soft);
		font-weight: 700;
		color: var(--accent);
	}
	.g-map-dot {
		width: 0.35rem;
		height: 0.35rem;
		flex-shrink: 0;
		margin: 0 0.15rem;
		border-radius: 999px;
		background: var(--line);
	}
	.g-icon-button {
		display: inline-grid;
		width: 1.6rem;
		height: 1.6rem;
		flex-shrink: 0;
		place-items: center;
		border-radius: 0.4rem;
	}
	.g-icon-button:hover {
		background: var(--bg-2);
	}
	.g-foot {
		display: grid;
		gap: 0.4rem;
		border-top: 1px solid var(--line);
		padding: 0.8rem 1rem;
	}
	.g-primary {
		display: inline-flex;
		min-height: 2.5rem;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		border-radius: 999px;
		background: var(--accent);
		padding: 0 1rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--accent-ink);
	}
	.g-primary:hover:not(:disabled) {
		filter: brightness(1.08);
	}
	.g-primary:disabled {
		opacity: 0.6;
	}
	.g-danger {
		display: inline-flex;
		min-height: 2.25rem;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--color-error, #e5484d);
	}
	.g-danger:hover {
		background: color-mix(in srgb, var(--color-error, #e5484d) 10%, transparent);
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
	.g-fab-icon {
		display: grid;
		place-items: center;
		transition: transform 250ms ease;
	}
	.g-fab-icon.is-open {
		transform: rotate(45deg);
	}
	.g-sheet {
		display: grid;
		gap: 1.1rem;
	}
	.g-sheet-actions {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 0.5rem;
		border-top: 1px solid var(--line);
		padding-top: 0.8rem;
	}
	@media (prefers-reduced-motion: reduce) {
		.g-tool,
		.g-fab-icon {
			transition: none;
		}
	}
</style>
