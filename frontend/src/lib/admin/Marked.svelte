<script lang="ts">
	/** A text with the part marked that a search was for. */
	import { highlight } from '#lib/highlight.js';

	let { text, query }: { text: string; query: string } = $props();
</script>

{#each highlight(text, query) as part, index (index)}
	{#if part.hit}<mark class="rounded-xs bg-[var(--accent-soft)] text-inherit">{part.text}</mark
		>{:else}{part.text}{/if}
{/each}
