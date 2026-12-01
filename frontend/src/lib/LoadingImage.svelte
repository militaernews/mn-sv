<script lang="ts">
	/** An image with a pulsing placeholder that fades in once it is available.
	 * Class and all remaining attributes are forwarded to the <img> itself so
	 * existing sizing/rounded styles keep working. */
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

	let loaded = $state(false);
	let failed = $state(false);

	// A new source starts a new load.
	$effect(() => {
		void src;
		loaded = false;
		failed = false;
	});
</script>

<span
	class="relative inline-block overflow-hidden align-middle {block ? 'block w-full' : ''}"
	class:w-full={block}
	aria-busy={!loaded && !failed}
>
	{#if !loaded && !failed}
		<span
			class="absolute inset-0 animate-pulse rounded-[inherit] bg-[var(--bg-2)]"
			aria-hidden="true"
		></span>
	{/if}
	<img
		{...rest}
		{src}
		{alt}
		{width}
		{height}
		{loading}
		class="{className} transition-opacity duration-500 ease-out {loaded
			? 'opacity-100'
			: 'opacity-0'}"
		onload={() => (loaded = true)}
		onerror={() => (failed = true)}
	/>
</span>
