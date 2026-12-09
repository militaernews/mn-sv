<script lang="ts">
	import type { MapSource } from '#lib/geo/MapSource';
	import IconDismiss from '~icons/lucide/x';

	let {
		sources,
		selectedIndex,
		onSelect,
		onClose
	}: {
		sources: MapSource[];
		selectedIndex: number;
		onSelect: (index: number) => void;
		onClose: () => void;
	} = $props();

	const categories = $derived([...new Set(sources.map((source) => source.category ?? 'Other'))]);
</script>

<div
	class="animate-in fade-in absolute top-4 right-4 z-[1001] flex max-h-[70vh] w-72 flex-col overflow-hidden rounded-xl border border-base-300/50 bg-base-100 shadow-lg"
>
	<div
		class="flex items-center justify-between border-b border-base-300/30 bg-gradient-to-r from-base-200 to-base-100 p-3"
	>
		<strong class="text-sm">Map layers</strong>
		<button class="btn btn-ghost btn-xs" onclick={onClose} aria-label="Close layers">
			<IconDismiss />
		</button>
	</div>
	<div class="space-y-3 overflow-y-auto p-3">
		{#each categories as category}
			<div>
				<p class="mb-1 text-[10px] font-bold tracking-wider uppercase opacity-50">{category}</p>
				<div class="space-y-1">
					{#each sources as source, index}
						{#if (source.category ?? 'Other') === category}
							<button
								class="btn w-full justify-start btn-xs {index === selectedIndex
									? 'btn-primary'
									: 'btn-ghost'}"
								onclick={() => {
									onSelect(index);
									onClose();
								}}
							>
								<span class="truncate">{source.name}</span>
							</button>
						{/if}
					{/each}
				</div>
			</div>
		{/each}
	</div>
</div>
