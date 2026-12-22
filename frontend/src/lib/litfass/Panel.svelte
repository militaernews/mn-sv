<script lang="ts">
	/** One part of the advert form with its heading. */
	import type { Snippet } from 'svelte';
	import type { NavIcon } from '#lib/sitePages.js';

	let {
		id,
		icon: Icon,
		title,
		text,
		children
	}: { id: string; icon: NavIcon; title: string; text: string; children: Snippet } = $props();
</script>

<section aria-labelledby="{id}-title">
	<header>
		<span aria-hidden="true"><Icon class="size-4" /></span>
		<div>
			<h2 id="{id}-title" tabindex="-1">{title}</h2>
			<p>{text}</p>
		</div>
	</header>
	{@render children()}
</section>

<style>
	section {
		display: grid;
		gap: 1.25rem;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.25rem;
	}
	header {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
	}
	header span {
		display: grid;
		width: 2.25rem;
		height: 2.25rem;
		flex: none;
		place-items: center;
		border-radius: 999px;
		background: var(--accent-soft);
		color: var(--accent);
	}
	h2 {
		font-size: 1.05rem;
		line-height: 1.25;
		font-weight: 800;
		color: var(--strong);
		outline: none;
		scroll-margin-top: calc(var(--site-header, 4rem) + 1.75rem);
	}
	p {
		margin-top: 0.15rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	@media (max-width: 30rem) {
		section {
			padding: 1rem;
		}
	}
</style>
