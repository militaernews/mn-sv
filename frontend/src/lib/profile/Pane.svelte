<script lang="ts">
	/** One card of the profile: a heading with its sign and what belongs to it. */
	import type { Component, Snippet } from 'svelte';

	let {
		id,
		title,
		icon: Icon,
		side,
		children
	}: {
		id: string;
		title: string;
		icon: Component;
		/** Right of the heading, for example a switch. */
		side?: Snippet;
		children: Snippet;
	} = $props();
</script>

<section class="pane" aria-labelledby={id}>
	<div class="top">
		<h2 {id}><Icon class="size-5" aria-hidden="true" />{title}</h2>
		{@render side?.()}
	</div>
	{@render children()}
</section>

<style>
	.pane {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: var(--card-radius);
		background: var(--card);
		padding: 1.15rem 1.25rem 1.3rem;
		font-size: 0.9375rem;
		line-height: 1.5;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		min-height: 2rem;
	}
	h2 {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-size: 1.125rem;
		font-weight: 800;
		letter-spacing: -0.01em;
		color: var(--strong);
	}
	h2 :global(svg) {
		flex: none;
		color: var(--accent);
	}
</style>
