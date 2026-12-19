<script lang="ts">
	import IconLayers from '~icons/lucide/layers';
	import type { CollectionInfo } from '#lib/viz/CollectionInfo';

	interface Props {
		collections: CollectionInfo[];
		selectedCollection: string;
	}

	let { collections, selectedCollection = $bindable() }: Props = $props();

	/** The default collection: the memes channels. Others, like newsmix, are opt-in. */
	const DEFAULT_COLLECTION = 'memes';

	const sorted = $derived(
		collections.toSorted(
			(a, b) =>
				Number(b.name === DEFAULT_COLLECTION) - Number(a.name === DEFAULT_COLLECTION) ||
				a.name.localeCompare(b.name)
		)
	);

	$effect(() => {
		if (!selectedCollection && sorted.length > 0) {
			selectedCollection = sorted[0].name;
		}
	});
</script>

{#if sorted.length > 0}
	<!-- Pills instead of a select: there are only a handful of collections and
	     seeing them all at once makes the filter obvious. The hidden input keeps
	     the no-JS form action working. -->
	<div class="flex flex-wrap items-center gap-1" role="group" aria-label="Collection">
		<IconLayers class="mr-0.5 size-3.5 shrink-0 text-[var(--muted)]" aria-hidden="true" />
		{#each sorted as { name, count } (name)}
			<button
				type="button"
				aria-pressed={selectedCollection === name}
				onclick={() => (selectedCollection = name)}
				class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium flinch transition-colors {selectedCollection ===
				name
					? 'bg-primary text-primary-content'
					: 'text-[var(--muted)] hover:bg-primary/10 hover:text-[var(--ink)]'}"
			>
				{name}
				<span class="opacity-60 tabular-nums">{count.toLocaleString()}</span>
			</button>
		{/each}
	</div>
	<input type="hidden" name="collection" value={selectedCollection} />
{:else}
	<div class="rounded-full px-3 py-1 text-xs text-[var(--muted)] italic">No collections</div>
{/if}
