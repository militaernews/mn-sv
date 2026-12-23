<script lang="ts">
	/** Jumps between the parts of a long page and says which one is on screen. Once the head of
	 *  the page is gone, the bar also says whom the page is about. */
	import type { Snippet } from 'svelte';
	import FilterChips from '#lib/FilterChips.svelte';
	import { m } from '#lib/paraglide/messages.js';

	interface Props {
		parts: { id: string; label: string }[];
		/** Id of the part on screen. */
		active: string;
		/** The head of the page is out of sight. */
		away: boolean;
		who: Snippet;
	}
	let { parts, active, away, who }: Props = $props();

	/** The part that was jumped to stays marked until the reader moves on: short parts at the end
	 *  of the page never reach the top of the screen. */
	let picked = $state<string | null>(null);
	const release = () => (picked = null);
</script>

<svelte:window
	onwheel={release}
	ontouchmove={release}
	onpointerdown={release}
	onkeydown={release}
/>

<nav class={['bar', away && 'is-away']} aria-label={m.docsOnThisPage()} data-sveltekit-replacestate>
	<button
		type="button"
		class="who"
		title={m.toTop()}
		aria-label={m.toTop()}
		inert={!away}
		onclick={() => window.scrollTo({ top: 0 })}
	>
		{@render who()}
	</button>
	<div class="parts">
		<FilterChips
			label={m.docsOnThisPage()}
			options={parts.map((part) => ({ ...part, href: `#${part.id}` }))}
			value={picked ?? active}
			onpick={(id) => (picked = id)}
			small
		/>
	</div>
</nav>

<style>
	.bar {
		position: sticky;
		top: calc(var(--site-header, 3.25rem) + 0.4rem);
		z-index: 30;
		display: flex;
		min-width: 0;
		align-items: center;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--bg-glass);
		padding: 0.15rem 0.6rem;
		backdrop-filter: blur(14px);
		transition: box-shadow 200ms ease;
	}
	.is-away {
		box-shadow: 0 10px 30px -16px rgb(0 0 0 / 0.5);
	}
	.parts {
		min-width: 0;
		flex: 1;
	}
	/* It grows out of the edge, and the chips move over. */
	.who {
		display: grid;
		min-width: 0;
		min-height: 2.75rem;
		flex: none;
		grid-template-columns: 0fr;
		align-items: center;
		border-radius: 999px;
		text-align: left;
		opacity: 0;
		transition:
			grid-template-columns 220ms ease,
			opacity 180ms ease,
			margin 220ms ease;
	}
	.is-away .who {
		grid-template-columns: 1fr;
		margin-right: 0.6rem;
		opacity: 1;
	}
	.who > :global(*) {
		min-width: 0;
		overflow: hidden;
	}
	@media (prefers-reduced-motion: reduce) {
		.bar,
		.who {
			transition: none;
		}
	}
</style>
