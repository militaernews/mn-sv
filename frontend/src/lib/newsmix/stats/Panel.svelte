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

<section
	{id}
	class="min-w-0 scroll-mt-[calc(var(--sticky-top)+3.5rem)] rounded-[1.1rem] border border-line bg-card px-4 py-[1.1rem] outline-none md:px-6 md:py-[1.35rem]"
	aria-labelledby="{id}-title"
	tabindex="-1"
>
	<h2 id="{id}-title" class="text-[1.05rem] font-extrabold text-strong">{title}</h2>
	{#if says}<p class="mt-1 max-w-[46rem] text-[0.9375rem] leading-normal text-pretty text-ink">
			{says}
		</p>{/if}
	{#if choices}<div
			class="mt-[0.85rem] flex min-w-0 flex-wrap items-center justify-between gap-x-5 gap-y-[0.6rem] [&>*]:min-w-0 [&>*]:max-w-full"
		>
			{@render choices()}
		</div>{/if}
	{@render children()}
</section>
