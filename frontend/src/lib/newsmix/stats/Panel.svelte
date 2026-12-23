<script lang="ts">
	/** One question of the statistics page: what it is about, the answer in a sentence, and the
	 *  figures behind it. */
	import type { Snippet } from 'svelte';

	interface Props {
		id: string;
		title: string;
		/** The answer, computed from the figures below it. */
		says?: string | null;
		/** Choices that change what the panel shows. */
		choices?: Snippet;
		children: Snippet;
	}
	let { id, title, says = null, choices, children }: Props = $props();
</script>

<section {id} class="panel" aria-labelledby="{id}-title" tabindex="-1">
	<h2 id="{id}-title">{title}</h2>
	{#if says}<p class="says">{says}</p>{/if}
	{#if choices}<div class="choices">{@render choices()}</div>{/if}
	{@render children()}
</section>

<style>
	.panel {
		min-width: 0;
		scroll-margin-top: calc(var(--site-header, 4rem) + 4.5rem);
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 1.1rem 1rem;
		outline: none;
	}
	h2 {
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	.says {
		max-width: 46rem;
		margin-top: 0.25rem;
		font-size: 0.9375rem;
		line-height: 1.5;
		text-wrap: pretty;
		color: var(--ink);
	}
	.choices {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem 1.25rem;
		min-width: 0;
		margin-top: 0.85rem;
	}
	/* A row of chips scrolls inside the panel instead of stretching it. */
	.choices > :global(*) {
		min-width: 0;
		max-width: 100%;
	}
	@media (width >= 48rem) {
		.panel {
			padding: 1.35rem 1.5rem;
		}
	}
</style>
