<script lang="ts">
	/** The standard column of a page: one width, one gutter, one vertical rhythm. */
	import type { Snippet } from 'svelte';

	let {
		width = 'default',
		class: extra = '',
		id,
		style,
		labelledby,
		children
	}: {
		width?: 'default' | 'wide' | 'reading' | 'flush';
		class?: string;
		id?: string;
		style?: string;
		labelledby?: string;
		children: Snippet;
	} = $props();
</script>

<main
	class={['page-shell', width !== 'default' && `page-shell--${width}`, extra]}
	{id}
	{style}
	aria-labelledby={labelledby}
>
	{@render children()}
</main>
