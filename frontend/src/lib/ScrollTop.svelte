<script lang="ts">
	import IconArrowUp from '~icons/lucide/arrow-up';
	import { onMount } from 'svelte';

	let visible = $state(false);

	onMount(() => {
		const onScroll = () => {
			visible = window.scrollY > 600;
		};
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => window.removeEventListener('scroll', onScroll);
	});

	function scrollTop() {
		window.scrollTo({ top: 0, behavior: 'smooth' });
	}
</script>

<button
	type="button"
	class="scroll-top"
	class:visible
	onclick={scrollTop}
	aria-label="Scroll to top"
>
	<IconArrowUp class="size-5" aria-hidden="true" />
</button>

<style>
	.scroll-top {
		position: fixed;
		right: 1.25rem;
		bottom: 5rem;
		z-index: 49;
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 9999px;
		border: 1px solid var(--line);
		background: color-mix(in srgb, var(--card) 85%, transparent);
		color: var(--muted);
		box-shadow: 0 4px 16px color-mix(in srgb, var(--bg) 40%, transparent);
		backdrop-filter: blur(12px);
		cursor: pointer;
		opacity: 0;
		transform: translateY(0.5rem) scale(0.95);
		pointer-events: none;
		transition:
			opacity 200ms ease,
			transform 200ms ease,
			color 150ms ease,
			border-color 150ms ease,
			box-shadow 150ms ease;
	}
	.scroll-top.visible {
		opacity: 1;
		transform: translateY(0) scale(1);
		pointer-events: auto;
	}
	.scroll-top:hover {
		color: var(--accent);
		border-color: color-mix(in srgb, var(--accent) 40%, var(--line));
		box-shadow: 0 6px 24px color-mix(in srgb, var(--accent) 15%, transparent);
	}
	.scroll-top:hover :global(svg) {
		transform: translateY(-2px);
	}
	.scroll-top :global(svg) {
		transition: transform 200ms ease;
	}
	.scroll-top:active {
		transform: scale(0.94);
	}
	@media (prefers-reduced-motion: reduce) {
		.scroll-top,
		.scroll-top :global(svg) {
			transition: none;
		}
		.scroll-top:hover :global(svg) {
			transform: none;
		}
	}
</style>
