<script lang="ts">
	/** A channel's name (and anything else passed in) as a link to it, or plain
	 * text when there is nowhere to go. */
	import type { Snippet } from 'svelte';
	import type { ChannelLink } from '#lib/newsmix/links.js';

	interface Props {
		link: ChannelLink | null;
		class?: string;
		children: Snippet;
	}

	let { link, class: className = '', children }: Props = $props();
</script>

{#if link?.external}
	<a href={link.href} target="_blank" rel="noopener noreferrer" class={className}
		>{@render children()}</a
	>
{:else if link}
	<a href={link.href} class={className}>{@render children()}</a>
{:else}
	<span class={className}>{@render children()}</span>
{/if}
