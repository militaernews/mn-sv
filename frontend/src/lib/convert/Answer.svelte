<script lang="ts">
	/** The answer of a converter in large type, with a line of context below it. */
	import type { Snippet } from 'svelte';

	let {
		big,
		unit,
		note,
		aside
	}: {
		big: string;
		/** Small, right behind the answer, e.g. "UTC". */
		unit?: string;
		note?: string;
		/** A small picture beside the answer. */
		aside?: Snippet;
	} = $props();
</script>

<div class="answer">
	{@render aside?.()}
	<div class="min-w-0">
		<p class="big">
			{big}{#if unit}{' '}<small>{unit}</small>{/if}
		</p>
		{#if note}<p class="note">{note}</p>{/if}
	</div>
</div>

<style>
	.answer {
		display: flex;
		align-items: center;
		gap: 1rem;
	}
	.big {
		font-size: clamp(1.45rem, 1rem + 2.2vw, 2.25rem);
		font-weight: 800;
		line-height: 1.15;
		letter-spacing: -0.02em;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
		overflow-wrap: anywhere;
	}
	small {
		font-size: 0.45em;
		font-weight: 700;
		letter-spacing: 0;
		color: var(--muted);
	}
	.note {
		margin-top: 0.3rem;
		font-size: 1rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
</style>
