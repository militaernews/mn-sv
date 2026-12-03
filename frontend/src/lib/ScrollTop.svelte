<script lang="ts">
	import { onMount } from 'svelte';
	import IconArrowUp from '~icons/lucide/arrow-up';
	import { m } from './paraglide/messages.js';

	let visible = $state(false);

	onMount(() => {
		const onScroll = () => {
			visible = window.scrollY > 420;
		};
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => window.removeEventListener('scroll', onScroll);
	});

	function top() {
		const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
	}
</script>

<button
	type="button"
	class="scroll-top"
	class:visible
	onclick={top}
	aria-label={m.backToTop()}
	title={m.backToTop()}
>
	<IconArrowUp class="size-5" aria-hidden="true" />
</button>

<style>
	.scroll-top {
		position: fixed;
		right: 1.25rem;
		bottom: calc(1.25rem + env(safe-area-inset-bottom, 0px));
		z-index: 40;
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 999px;
		border: 1px solid color-mix(in srgb, var(--accent) 40%, var(--line));
		background: color-mix(in srgb, var(--card) 88%, var(--bg));
		color: var(--accent);
		box-shadow: 0 8px 24px #0002;
		backdrop-filter: blur(8px);
		opacity: 0;
		transform: translateY(12px) scale(0.9);
		pointer-events: none;
		transition:
			opacity 220ms ease,
			transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
			border-color 150ms ease,
			background-color 150ms ease,
			color 150ms ease;
	}
	.scroll-top.visible {
		opacity: 1;
		transform: none;
		pointer-events: auto;
	}
	.scroll-top:hover {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	.scroll-top:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		.scroll-top {
			transition: none;
		}
	}
</style>
