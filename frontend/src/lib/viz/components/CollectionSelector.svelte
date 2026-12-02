<script lang="ts">
	import type { CollectionInfo } from '#lib/viz/CollectionInfo';

	interface Props {
		collections: CollectionInfo[];
		selectedCollection: string;
	}

	let { collections, selectedCollection = $bindable() }: Props = $props();

	/** The default collection: the memes channels. Others, like newsmix, are opt-in. */
	const DEFAULT_COLLECTION = 'memes';

	const sorted = $derived(
		[...collections].sort(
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
	<select
		bind:value={selectedCollection}
		name="collection"
		class="w-full min-w-0 truncate rounded-full field-control py-2 pr-9 pl-4 text-sm"
	>
		{#each sorted as { name, count } (name)}
			<option value={name}>
				{name} ({count.toLocaleString()})
			</option>
		{/each}
	</select>
{:else}
	<div class="panel-muted rounded-full px-4 py-2 text-xs text-base-content/60 italic">
		No collections
	</div>
{/if}
