<script lang="ts">
	/** A card of searches, one line each. */
	import SearchRow from './SearchRow.svelte';
	import type { ToolHit } from './search.js';

	let {
		hits,
		context = false,
		anchored = false,
		plain = false
	}: {
		hits: readonly ToolHit[];
		context?: boolean;
		anchored?: boolean;
		/** Without its own frame, for a list inside a card. */
		plain?: boolean;
	} = $props();
</script>

<!-- `list-style: none` takes the list role away in Safari. -->
<ul role="list" class={[!plain && 'framed']}>
	{#each hits as hit (hit.id)}<SearchRow {hit} {context} {anchored} />{/each}
</ul>

<style>
	.framed {
		overflow: clip;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
	}
	ul > :global(li + li) {
		border-top: 1px solid var(--line);
	}
</style>
