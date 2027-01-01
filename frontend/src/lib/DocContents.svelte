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

<ol bind:this={list} class="toc">
	{#if marker}
		<li
			class="marker"
			role="presentation"
			style:height="{marker.height}px"
			style:transform="translateY({marker.top}px)"
		></li>
	{/if}
	{#each toc as entry, i (entry.id)}
		<li>
			<a
				href="#{entry.id}"
				class={[entry.depth === 3 && 'is-sub', i < here && 'is-past']}
				aria-current={entry.id === active ? 'location' : undefined}
				onclick={onpick}
			>
				{entry.text}
			</a>
		</li>
	{/each}
</ol>

<style>
	.toc {
		position: relative;
		border-left: 2px solid var(--line);
		font-size: 0.875rem;
		line-height: 1.35;
	}
	.marker {
		position: absolute;
		top: 0;
		left: -2px;
		width: 2px;
		border-radius: 2px;
		background: var(--accent);
		transition:
			transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
			height 220ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	a {
		display: block;
		padding: 0.34rem 0.5rem 0.34rem 0.85rem;
		color: var(--muted);
		transition: color 150ms ease;
	}
	a.is-sub {
		padding-left: 1.7rem;
	}
	a.is-past {
		color: color-mix(in srgb, var(--strong) 72%, var(--muted));
	}
	a:hover {
		color: var(--accent);
	}
	a[aria-current] {
		font-weight: 700;
		color: var(--strong);
	}
	@media (any-pointer: coarse) {
		a {
			display: flex;
			min-height: 2.75rem;
			align-items: center;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.marker,
		a {
			transition: none;
		}
	}
</style>
