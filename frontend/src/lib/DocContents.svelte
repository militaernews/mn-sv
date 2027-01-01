<script lang="ts">
	/** The sections of a guide. A marker travels to the one being read. */
	import type { TocEntry } from './server/content/docs.js';

	let {
		toc,
		active,
		onpick
	}: {
		toc: TocEntry[];
		/** Id of the section being read. */
		active: string;
		onpick?: () => void;
	} = $props();

	let list = $state<HTMLElement>();
	let marker = $state<{ top: number; height: number } | null>(null);
	const here = $derived(toc.findIndex((entry) => entry.id === active));

	$effect(() => {
		if (!list) return;
		const link = list.querySelector<HTMLElement>(`a[href="#${CSS.escape(active)}"]`);
		const place = () => {
			marker = link ? { top: link.offsetTop, height: link.offsetHeight } : null;
		};
		place();
		// Keep the current entry in view when the list itself scrolls.
		const box = list.parentElement;
		if (link && box && box.scrollHeight > box.clientHeight) {
			const top = link.offsetTop - box.clientHeight / 2;
			box.scrollTo({ top });
		}
		// Closed panels have no size yet, and long entries wrap when the width changes.
		const observer = new ResizeObserver(place);
		observer.observe(list);
		return () => observer.disconnect();
	});
</script>

<ol bind:this={list} class="relative border-l-2 border-line text-sm leading-[1.35]">
	{#if marker}
		<li
			class="absolute top-0 -left-0.5 w-0.5 rounded-[2px] bg-accent transition-[transform,height] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
			role="presentation"
			style:height="{marker.height}px"
			style:transform="translateY({marker.top}px)"
		></li>
	{/if}
	{#each toc as entry, i (entry.id)}
		{const current = $derived(entry.id === active)}
		<li>
			<a
				href="#{entry.id}"
				class={[
					'block pr-2 py-[0.34rem] transition-colors duration-150 motion-reduce:transition-none [@media(any-pointer:coarse)]:flex [@media(any-pointer:coarse)]:min-h-11 [@media(any-pointer:coarse)]:items-center',
					entry.depth === 3 ? 'pl-[1.7rem]' : 'pl-[0.85rem]',
					current
						? 'font-bold text-strong'
						: i < here
							? 'text-[color-mix(in_srgb,var(--strong)_72%,var(--muted))] hover:text-accent'
							: 'text-muted hover:text-accent'
				]}
				aria-current={current ? 'location' : undefined}
				onclick={onpick}
			>
				{entry.text}
			</a>
		</li>
	{/each}
</ol>
