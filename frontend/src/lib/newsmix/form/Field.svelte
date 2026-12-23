<script lang="ts">
	/** A control with its label above and, below, what to know about it or what is wrong with it.
	 *  The control points to that line with `aria-describedby="{id}-about"`. */
	import type { Snippet } from 'svelte';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import IconSparkles from '~icons/lucide/sparkles';
	import { m } from '#lib/paraglide/messages.js';

	interface Props {
		id: string;
		label: string;
		required?: boolean;
		error?: string;
		hint?: string;
		/** Filled in from what Newsmix knows; the hint says so until it is edited. */
		auto?: boolean;
		children: Snippet;
	}
	let { id, label, required = false, error, hint, auto = false, children }: Props = $props();
</script>

<div class={['field', auto && 'auto']}>
	<label for={id}
		>{label}{#if required}<span aria-hidden="true"> *</span>{/if}</label
	>
	{@render children()}
	{#if error}
		<p class="wrong" id="{id}-about">
			<IconCircleAlert class="size-4" aria-hidden="true" />{error}
		</p>
	{:else if auto}
		<p id="{id}-about"><IconSparkles class="size-4" aria-hidden="true" />{m.nmFormAuto()}</p>
	{:else if hint}
		<p id="{id}-about">{hint}</p>
	{/if}
</div>

<style>
	.field {
		min-width: 0;
	}
	label {
		display: block;
		margin-bottom: 0.35rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink);
	}
	p {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		margin-top: 0.35rem;
		font-size: 0.8rem;
		line-height: 1.4;
		color: var(--muted);
	}
	p > :global(svg) {
		flex: none;
	}
	.auto p {
		color: var(--accent);
	}
	.wrong {
		font-weight: 600;
		color: color-mix(in srgb, var(--color-error) 72%, var(--ink));
	}
</style>
