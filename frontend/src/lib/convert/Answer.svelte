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

<div class="flex items-center gap-4">
	{@render aside?.()}
	<div class="min-w-0">
		<p
			class="text-[clamp(1.45rem,1rem+2.2vw,2.25rem)] leading-[1.15] font-extrabold tracking-[-0.02em] text-strong tabular-nums [overflow-wrap:anywhere]"
		>
			{big}{#if unit}{' '}<small class="text-[0.45em] font-bold tracking-normal text-muted"
					>{unit}</small
				>{/if}
		</p>
		{#if note}<p class="mt-[0.3rem] text-base text-muted tabular-nums">{note}</p>{/if}
	</div>
</div>
