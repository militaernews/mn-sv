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

	const frame = $derived.by(() => {
		const max =
			width === 'wide' ? 'max-w-wide' : width === 'reading' ? 'max-w-reading' : 'max-w-page';
		const pad =
			width === 'flush'
				? 'p-0'
				: 'px-[var(--page-gutter)] pt-[var(--page-top)] pb-[var(--page-bottom)]';
		return ['mx-auto w-full min-w-0', max, pad];
	});
</script>

<main class={[...frame, extra]} {id} {style} aria-labelledby={labelledby}>
	{@render children()}
</main>
