<script lang="ts">
	/** An image with a pulsing placeholder in the image's own shape that fades in
	 * once loaded. The `class` and remaining attributes go to the <img>; its
	 * `rounded-*` and `size-*`/`w-*`/`h-*` classes also shape the placeholder, so a
	 * round logo never sits in a square box. */
	import { tick } from 'svelte';
	interface Props {
		src: string;
		alt?: string;
		class?: string;
		width?: number | string;
		height?: number | string;
		loading?: 'lazy' | 'eager';
		block?: boolean;
		[key: string]: unknown;
	}
	let {
		src,
		alt = '',
		class: className = '',
		width,
		height,
		loading = 'lazy',
		block = false,
		...rest
	}: Props = $props();

	let img = $state<HTMLImageElement>();
	let loaded = $state(false);
	let failed = $state(false);

	/** Classes the wrapper shares with the image so the placeholder matches it. */
	const shape = $derived(
		className
			.split(/\s+/)
			.filter((token) => /^(?:[a-z0-9]+:)?(?:rounded|size-|w-|h-|aspect-|shrink-)/.test(token))
			.join(' ')
	);

	// A new source starts a new load. Images that finished before hydration
	// (cache, fast network) never fire `load` again, so check `complete` too.
	// Defer the check so it does not flip state during hydration.
	$effect(() => {
		void src;
		failed = false;
		loaded = false;
		// The pre-hydration `load`/`error` replay attributes are blocked by the
		// content security policy, so a finished image is settled from its state.
		tick().then(() => {
			if (!img?.complete) return;
			if (img.naturalWidth > 0) loaded = true;
			else if (img.currentSrc) failed = true;
		});
	});
</script>

<span
	class="relative inline-block align-middle {shape} {block ? 'block w-full' : ''}"
	aria-busy={!loaded && !failed}
>
	<span
		class="absolute inset-0 rounded-[inherit] bg-[var(--bg-2)] {failed ? '' : 'pulse'}"
		class:hidden={loaded}
		aria-hidden="true"
	></span>
	<img
		{...rest}
		bind:this={img}
		{src}
		{alt}
		{width}
		{height}
		{loading}
		decoding="async"
		class="{className} relative transition-[opacity,transform] duration-500 ease-out {loaded
			? 'opacity-100'
			: 'opacity-0'}"
		onload={() => (loaded = true)}
		onerror={() => (failed = true)}
	/>
</span>

<style>
	/* A soft shimmer instead of a hard blink; still for reduced motion. */
	.pulse {
		background-image: linear-gradient(
			100deg,
			transparent 30%,
			color-mix(in srgb, var(--card) 70%, transparent) 50%,
			transparent 70%
		);
		background-size: 200% 100%;
		animation: shimmer 1.4s ease-in-out infinite;
	}
	@keyframes shimmer {
		from {
			background-position: 150% 0;
		}
		to {
			background-position: -50% 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pulse {
			animation: none;
		}
	}
</style>
