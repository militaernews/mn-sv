<script lang="ts">
	/** The frame of the advert pages. It also defines the colours for good, doubtful and bad
	 *  news: the site's own ones are made for surfaces and too weak as text. */
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
</script>

<main>{@render children()}</main>

<style>
	main {
		--good: light-dark(
			color-mix(in oklab, var(--color-success) 92%, black),
			color-mix(in oklab, var(--color-success) 55%, white)
		);
		--doubt: light-dark(
			color-mix(in oklab, var(--color-warning) 88%, black),
			color-mix(in oklab, var(--color-warning) 45%, white)
		);
		--bad: light-dark(
			color-mix(in oklab, var(--color-error) 82%, black),
			color-mix(in oklab, var(--color-error) 60%, white)
		);
		width: 100%;
		max-width: 76rem;
		margin-inline: auto;
		padding: 1.25rem clamp(1rem, 3vw, 2rem) 4rem;
	}
</style>
