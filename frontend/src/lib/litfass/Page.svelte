<script lang="ts">
	/** The frame of the advert pages with the look of their buttons. It also defines the colours
	 *  for good, doubtful and bad news: the site's own ones are made for surfaces and too weak as
	 *  text. */
	import type { Snippet } from 'svelte';
	import PageShell from '#lib/PageShell.svelte';

	let { children }: { children: Snippet } = $props();
</script>

<PageShell>
	<div class="lf-page">{@render children()}</div>
</PageShell>

<style>
	.lf-page {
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
	}
	:global(main) :global(.lf-button),
	:global(main) :global(.lf-link) {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		font-size: 0.9rem;
		font-weight: 700;
	}
	:global(main) :global(.lf-button) {
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 1.1rem;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			transform 150ms ease;
	}
	:global(main) :global(.lf-button:hover) {
		border-color: var(--accent);
	}
	:global(main) :global(.lf-button:active) {
		transform: scale(0.97);
	}
	:global(main) :global(.lf-button:disabled) {
		opacity: 0.55;
		pointer-events: none;
	}
	:global(main) :global(.lf-button.is-main) {
		border-color: transparent;
		background: var(--accent);
		color: var(--accent-ink);
	}
	/* A small button keeps the tap area of a big one. */
	:global(main) :global(.lf-button.is-small) {
		position: relative;
		min-height: 2.25rem;
		padding: 0 0.85rem;
		font-size: 0.825rem;
	}
	:global(main) :global(.lf-button.is-small)::after {
		content: '';
		position: absolute;
		inset: -0.3rem 0;
	}
	:global(main) :global(.lf-link) {
		color: var(--accent);
	}
	/* What opens beside a button: a menu or a closer look at an advert. */
	:global(main) :global(.lf-float) {
		position: fixed;
		inset: auto;
		/* Of the room between its button and the far edge of the screen. */
		max-width: calc(100% - 1.5rem);
		margin: 0.3rem 0;
		border: 1px solid var(--line);
		background: var(--card);
		color: var(--ink);
		box-shadow: 0 18px 44px -16px rgb(2 12 30 / 0.6);
		position-area: block-end span-inline-start;
		position-try-fallbacks:
			flip-block,
			flip-inline,
			flip-block flip-inline;
	}
	:global(main) :global(.lf-link:hover) {
		text-decoration: underline;
	}
	@media (prefers-reduced-motion: no-preference) {
		:global(main) :global(.lf-float:popover-open) {
			animation: lf-float 120ms ease-out;
		}
	}
	@keyframes -global-lf-float {
		from {
			opacity: 0;
			transform: translateY(-0.25rem);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		:global(main) :global(.lf-button) {
			transition: none;
		}
		:global(main) :global(.lf-button:active) {
			transform: none;
		}
	}
</style>
