<script lang="ts">
	/** Empty or no-result state with an optional action, in one consistent frame. */
	import type { Component, Snippet } from 'svelte';
	import type { NavIcon } from './sitePages.js';

	let {
		title,
		text,
		icon: Icon,
		children,
		role = 'status'
	}: {
		title: string;
		text?: string;
		icon?: NavIcon | Component<{ class?: string; 'aria-hidden'?: 'true' }>;
		children?: Snippet;
		role?: 'status' | 'alert' | 'none';
	} = $props();
</script>

<div
	class="mn-empty grid justify-items-start gap-2.5 rounded-card border border-dashed border-line bg-card/60 p-6 text-muted"
	role={role === 'none' ? undefined : role}
>
	{#if Icon}
		<span class="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent">
			<Icon class="size-5" aria-hidden="true" />
		</span>
	{/if}
	<strong>{title}</strong>
	{#if text}<p>{text}</p>{/if}
	{@render children?.()}
</div>
