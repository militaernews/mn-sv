<script lang="ts">
	import { onMount } from 'svelte';

	let progress = $state(0);
	let visible = $state(false);

	onMount(() => {
		const onScroll = () => {
			const max = document.documentElement.scrollHeight - window.innerHeight;
			const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
			progress = p;
			visible = window.scrollY > 24 && max > 120;
		};
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', onScroll, { passive: true });
		return () => {
			window.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', onScroll);
		};
	});
</script>

<div class="scroll-progress" class:visible aria-hidden="true">
	<div class="scroll-progress-bar" style="transform: scaleX({progress})"></div>
</div>

<style>
	.scroll-progress {
		position: fixed;
		inset: 0 0 auto 0;
		height: 2px;
		z-index: 60;
		background: color-mix(in srgb, var(--accent) 12%, transparent);
		opacity: 0;
		transition: opacity 200ms ease;
		pointer-events: none;
	}
	.scroll-progress.visible {
		opacity: 1;
	}
	.scroll-progress-bar {
		height: 100%;
		width: 100%;
		transform-origin: left center;
		background: linear-gradient(90deg, var(--accent), color-mix(in srgb, var(--accent) 70%, var(--strong)));
		box-shadow: 0 0 8px color-mix(in srgb, var(--accent) 50%, transparent);
		will-change: transform;
	}
	@media (prefers-reduced-motion: reduce) {
		.scroll-progress {
			transition: none;
		}
	}
</style>
