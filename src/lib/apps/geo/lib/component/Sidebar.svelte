<script lang="ts">
	import FluentEmojiFloppyDisk from '~icons/lucide/save';
	import FluentEmojiRoundPushpin from '~icons/lucide/map-pin';
	import FluentEmojiWorldMap from '~icons/lucide/map';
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
	import IconBox from '~icons/lucide/box';
	import IconCircleCheck from '~icons/lucide/circle-check';
	import BottomSheet from '#geo/component/BottomSheet.svelte';
	import type { MapSource } from '#geo/MapSource';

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

	// Gruppiere Karten nach Kategorie
	const groupedMaps = $derived.by(() => {
		const groups: Record<string, { name: string; index: number; isCustom: boolean }[]> = {};
		mapSources.forEach((source, index) => {
			const category = source.category || 'Andere';
			if (!groups[category]) groups[category] = [];
			groups[category].push({ name: source.name, index, isCustom: source.isCustom });
		});
		return groups;
	});
</script>

{#if !isMobile}
	<div class="absolute top-4 left-4 z-[4000]">
		<div class="dropdown dropdown-bottom">
			<label
				tabindex="0"
				class="btn btn-circle shadow-lg transition-all duration-200 ease-out btn-md btn-primary hover:scale-110 hover:shadow-xl"
			>
				<FluentEmojiPlus class="size-6" />
			</label>
			<ul
				tabindex="0"
				class="dropdown-content menu z-[4001] mt-3 max-h-[80vh] w-80 flex-nowrap overflow-y-auto rounded-lg border border-base-300/50 bg-base-100 p-2 shadow-2xl backdrop-blur-sm"
			>
				<li class="menu-title text-xs font-semibold tracking-wide opacity-40">Tools</li>
				<li>
					<button class="transition-colors duration-150 hover:bg-primary/10" onclick={onAddCircle}>
						<FluentEmojiRoundPushpin class="size-5" />
						Add Marker
					</button>
				</li>
				<li>
					<button
						class="{displayLegend
							? 'bg-primary/20 text-primary'
							: ''} transition-colors duration-150 hover:bg-primary/15"
						onclick={onToggleLegend}
					>
						<FluentEmojiEye class="size-5" />
						Toggle Legend
					</button>
				</li>
				<li>
					<button
						class="{isLeafletActive
							? 'bg-primary/20 text-primary'
							: ''} transition-colors duration-150 hover:bg-primary/15"
						onclick={onToggleLeaflet}
					>
						<FluentEmojiMap class="size-5" />
						Advanced Leaflet
					</button>
				</li>
				<li>
					<button
						class="{isInfraSearchActive
							? 'bg-primary/20 text-primary'
							: ''} transition-colors duration-150 hover:bg-primary/15"
						onclick={onToggleInfraSearch}
					>
						<FluentEmojiMagnifyingGlass class="size-5" />
						Infrastructure Search
					</button>
				</li>

				<li>
					<button
						class="{isSunToolActive
							? 'bg-primary/20 text-primary'
							: ''} transition-colors duration-150 hover:bg-primary/15"
						onclick={onOpenSunTool}
					>
						<FluentEmojiSun class="size-5" />
						Sun position
					</button>
				</li>
				<li>
					<button
						class="{isGeolocalizationActive
							? 'bg-primary/20 text-primary'
							: ''} transition-colors duration-150 hover:bg-primary/15"
						onclick={onToggleGeolocalization}
					>
						<CrosshairsIcon class="size-5" />
						Geolocalize
					</button>
				</li>
				<li>
					<button
						class="{isLayersActive
							? 'bg-primary/20 text-primary'
							: ''} transition-colors duration-150 hover:bg-primary/15"
						onclick={onToggleLayers}
					>
						<IconLayers class="size-5" />
						Layers
					</button>
				</li>
				<li>
					<button
						class="{is3DActive
							? 'bg-primary/20 text-primary'
							: ''} transition-colors duration-150 hover:bg-primary/15"
						onclick={onToggle3D}
					>
						<IconBox class="size-5" />
						3D buildings
					</button>
				</li>
				<li>
					<button
						class="{uncheckedOnly
							? 'bg-primary/20 text-primary'
							: ''} transition-colors duration-150 hover:bg-primary/15"
						onclick={onToggleUnchecked}
					>
						<IconCircleCheck class="size-5" />
						Unchecked only ({checkedSpots} ✓)
					</button>
				</li>

				<div class="divider my-2 opacity-10"></div>
				<li class="menu-title text-xs font-semibold tracking-wide opacity-40">Measurement</li>
				<li>
					<button
						class="{measureMode === 'distance'
							? 'bg-primary text-primary-content'
							: ''} transition-colors duration-150 hover:bg-primary/20"
						onclick={() => onToggleMeasure('distance')}
					>
						<FluentEmojiStraightRuler class="size-5" />
						Measure Distance
					</button>
				</li>
				<li>
					<button
						class="{measureMode === 'area'
							? 'bg-primary text-primary-content'
							: ''} transition-colors duration-150 hover:bg-primary/20"
						onclick={() => onToggleMeasure('area')}
					>
						<FluentEmojiTriangularRuler class="size-5" />
						Measure Area
					</button>
				</li>

				<div class="divider my-2 opacity-10"></div>
				<li class="menu-title text-xs font-semibold tracking-wide opacity-40">Data</li>
				<li>
					<button
						onclick={() => {
							const data = JSON.stringify(circles);
							const blob = new Blob([data], { type: 'application/json' });
							const url = URL.createObjectURL(blob);
							const a = document.createElement('a');
							a.href = url;
							a.download = 'markers.json';
							a.click();
						}}
					>
						<FluentEmojiFloppyDisk class="size-5" />
						Export Markers
					</button>
				</li>
				<li>
					<button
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
											const imported = JSON.parse(content);
											onImportMarkers(imported);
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
						<FluentEmojiPlus class="size-5" />
						Import Markers
					</button>
				</li>

				<div class="divider my-2 opacity-10"></div>
				<li class="menu-title text-xs font-semibold tracking-wide opacity-40">Maps</li>
				<li>
					<button onclick={onOpenMapModal}>
						<FluentEmojiPlus class="size-5" />
						Add Custom Map
					</button>
				</li>

				{#each Object.entries(groupedMaps) as [category, maps]}
					<div class="collapse-arrow collapse join-item border-b border-base-300 last:border-b-0">
						<input type="checkbox" class="min-h-0" />
						<div
							class="collapse-title min-h-0 px-4 py-2 text-xs font-bold tracking-wider uppercase opacity-60"
						>
							{category}
						</div>
						<div class="collapse-content p-0">
							<ul class="menu menu-sm p-0">
								{#each maps as map}
									<li>
										<div
											class="flex items-center justify-between p-2 {selectedMapIndex ===
												map.index && !isLeafletActive
												? 'bg-primary/10 font-bold text-primary'
												: ''}"
										>
											<button
												class="flex-1 truncate text-left text-xs"
												onclick={() => onSwitchMap(map.index)}
											>
												{map.name}
											</button>
											{#if map.isCustom}
												<button
													class="btn h-6 w-6 btn-ghost p-0 btn-xs"
													onclick={(e) => {
														e.stopPropagation();
														onRemoveCustomMap(map.index);
													}}
												>
													<FluentEmojiCrossMark class="size-3" />
												</button>
											{/if}
										</div>
									</li>
								{/each}
							</ul>
						</div>
					</div>
				{/each}

				<div class="divider my-2 opacity-10"></div>
				<li>
					<button
						class="text-error transition-colors duration-150 hover:bg-error/10"
						onclick={onClearCirclesAndLegend}
					>
						<FluentEmojiWastebasket class="size-5" />
						Clear All
					</button>
				</li>
				<li class="p-2">
					<button
						type="button"
						class="btn w-full btn-primary btn-sm"
						onclick={onCaptureScreenshot}
						disabled={isCapturingScreenshot}
					>
						{#if isCapturingScreenshot}
							<span class="loading loading-xs loading-spinner"></span>
							Exporting…
						{:else}
							<IconCamera class="mr-1 size-4" />
							Export PNG
						{/if}
					</button>
				</li>
			</ul>
		</div>
	</div>
{:else}
	<!-- Mobile: FAB that opens a bottom sheet -->
	<div class="fixed bottom-5 left-5 z-[4000]">
		<button
			class="btn btn-circle size-12 bg-base-100/90 shadow-xl backdrop-blur-xl transition-all duration-300 hover:scale-105"
			onclick={() => (showMobilePanel = !showMobilePanel)}
		>
			<div class="transform transition-transform duration-300 {showMobilePanel ? 'rotate-45' : ''}">
				<FluentEmojiPlus class="size-5 text-base-content" />
			</div>
		</button>
	</div>

	<BottomSheet bind:open={showMobilePanel} title="Menu">
		<!-- Action buttons -->
		<div class="mb-4 grid grid-cols-2 gap-3">
			<button
				class="btn h-16 flex-col gap-1 rounded-xl btn-ghost hover:bg-primary/10"
				onclick={handleActionClick(onAddCircle)}
			>
				<FluentEmojiRoundPushpin class="size-6 text-primary" />
				<span class="text-xs">Marker</span>
			</button>

			<button
				class="btn h-16 flex-col gap-1 rounded-xl btn-ghost hover:bg-primary/10 {displayLegend
					? 'bg-primary/20'
					: ''}"
				onclick={handleActionClick(onToggleLegend)}
			>
				<FluentEmojiEye class="size-6 {displayLegend ? 'text-primary' : 'text-base-content/70'}" />
				<span class="text-xs">Legend</span>
			</button>

			<button
				class="btn h-16 flex-col gap-1 rounded-xl btn-ghost hover:bg-primary/10 {isLeafletActive
					? 'bg-primary/20'
					: ''}"
				onclick={handleActionClick(onToggleLeaflet)}
			>
				<FluentEmojiMap
					class="size-6 {isLeafletActive ? 'text-primary' : 'text-base-content/70'}"
				/>
				<span class="text-xs">Leaflet</span>
			</button>

			<button
				class="btn h-16 flex-col gap-1 rounded-xl btn-ghost hover:bg-primary/10 {isInfraSearchActive
					? 'bg-primary/20'
					: ''}"
				onclick={handleActionClick(onToggleInfraSearch)}
			>
				<FluentEmojiMagnifyingGlass
					class="size-6 {isInfraSearchActive ? 'text-primary' : 'text-base-content/70'}"
				/>
				<span class="text-xs">Search</span>
			</button>

			<button
				class="btn h-16 flex-col gap-1 rounded-xl btn-ghost hover:bg-primary/10"
				onclick={handleActionClick(onCaptureScreenshot)}
				disabled={isCapturingScreenshot}
			>
				{#if isCapturingScreenshot}
					<span class="loading loading-sm loading-spinner text-primary"></span>
				{:else}
					<FluentEmojiFloppyDisk class="size-6 text-primary" />
				{/if}
				<span class="text-xs">Export PNG</span>
			</button>

			<button
				class="btn h-16 flex-col gap-1 rounded-xl btn-ghost hover:bg-primary/10"
				onclick={handleActionClick(onOpenMapModal)}
			>
				<FluentEmojiPlus class="size-6 text-primary" />
				<span class="text-xs">Add Map</span>
			</button>

			<button
				class="btn h-16 flex-col gap-1 rounded-xl btn-ghost hover:bg-primary/10 {isSunToolActive
					? 'bg-primary/20'
					: ''}"
				onclick={handleActionClick(onOpenSunTool)}
			>
				<FluentEmojiSun class="size-6" />
				<span class="text-xs">Sun</span>
			</button>

			<button
				class="btn h-16 flex-col gap-1 rounded-xl btn-ghost hover:bg-primary/10 {isGeolocalizationActive
					? 'bg-primary/20'
					: ''}"
				onclick={handleActionClick(onToggleGeolocalization)}
			>
				<CrosshairsIcon
					class="size-6 {isGeolocalizationActive ? 'text-primary' : 'text-base-content/70'}"
				/>
				<span class="text-xs">Geolocalize</span>
			</button>

			<button
				class="btn h-16 flex-col gap-1 rounded-xl btn-ghost hover:bg-primary/10 {isLayersActive
					? 'bg-primary/20'
					: ''}"
				onclick={handleActionClick(onToggleLayers)}
			>
				<IconLayers class="size-6" />
				<span class="text-xs">Layers</span>
			</button>

			<button
				class="btn h-16 flex-col gap-1 rounded-xl btn-ghost hover:bg-primary/10 {is3DActive
					? 'bg-primary/20'
					: ''}"
				onclick={handleActionClick(onToggle3D)}
			>
				<IconBox class="size-6" />
				<span class="text-xs">3D</span>
			</button>

			<button
				class="btn h-16 flex-col gap-1 rounded-xl btn-ghost hover:bg-primary/10 {uncheckedOnly
					? 'bg-primary/20'
					: ''}"
				onclick={handleActionClick(onToggleUnchecked)}
			>
				<IconCircleCheck class="size-6" />
				<span class="text-xs">Unchecked</span>
			</button>
		</div>

		<!-- Map list grouped -->
		<div class="space-y-2">
			{#each Object.entries(groupedMaps) as [category, maps]}
				<div class="px-2 text-[10px] font-bold uppercase opacity-40">{category}</div>
				<div class="space-y-1">
					{#each maps as map}
						<div
							class="flex items-center gap-2 rounded-lg p-2 hover:bg-base-200/50 {selectedMapIndex ===
								map.index && !isLeafletActive
								? 'bg-primary/20'
								: ''}"
						>
							{#if selectedMapIndex === map.index && !isLeafletActive}<FluentEmojiWorldMap
									class="size-5 text-primary"
								/>{/if}
							<button
								class="flex-1 truncate text-left text-sm"
								onclick={() => handleMapSwitch(map.index)}
							>
								{map.name}
							</button>
							{#if map.isCustom}
								<button
									class="btn h-6 w-6 btn-ghost p-0 text-error btn-xs"
									onclick={(e) => {
										e.stopPropagation();
										onRemoveCustomMap(map.index);
									}}
								>
									<FluentEmojiCrossMark class="size-3" />
								</button>
							{/if}
						</div>
					{/each}
				</div>
			{/each}
		</div>

		<!-- Clear button -->
		<button
			class="btn mt-3 w-full rounded-xl btn-ghost text-error hover:bg-error/10"
			onclick={handleActionClick(onClearCirclesAndLegend)}
		>
			<FluentEmojiWastebasket class="size-5" />
			Clear
		</button>
	</BottomSheet>
{/if}
