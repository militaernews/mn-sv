<script lang="ts">
	/** The frame of the advert pages with the look of their buttons. It also defines the colours
	 *  for good, doubtful and bad news: the site's own ones are made for surfaces and too weak as
	 *  text. */
	import type { Snippet } from 'svelte';
	import PageShell from '#lib/PageShell.svelte';

	let { children }: { children: Snippet } = $props();
</script>

<PageShell>
	<div
		class="lf-page [--good:light-dark(color-mix(in_oklab,var(--color-success)_92%,black),color-mix(in_oklab,var(--color-success)_55%,white))] [--doubt:light-dark(color-mix(in_oklab,var(--color-warning)_88%,black),color-mix(in_oklab,var(--color-warning)_45%,white))] [--bad:light-dark(color-mix(in_oklab,var(--color-error)_82%,black),color-mix(in_oklab,var(--color-error)_60%,white))]"
	>
		{@render children()}
	</div>
</PageShell>

<style>
	@keyframes -global-lf-float {
		from {
			opacity: 0;
			transform: translateY(-0.25rem);
		}
	}
</style>
