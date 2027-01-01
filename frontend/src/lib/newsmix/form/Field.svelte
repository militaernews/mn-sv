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

<div class="min-w-0">
	<label for={id} class="mb-[0.35rem] block text-sm font-semibold text-ink"
		>{label}{#if required}<span aria-hidden="true"> *</span>{/if}</label
	>
	{@render children()}
	{#if error}
		<p
			class="mt-[0.35rem] flex items-center gap-[0.35rem] text-[0.8rem] leading-[1.4] font-semibold text-[color-mix(in_srgb,var(--color-error)_72%,var(--ink))]"
			id="{id}-about"
		>
			<IconCircleAlert class="size-4 shrink-0" aria-hidden="true" />{error}
		</p>
	{:else if auto}
		<p
			class="mt-[0.35rem] flex items-center gap-[0.35rem] text-[0.8rem] leading-[1.4] text-accent"
			id="{id}-about"
		>
			<IconSparkles class="size-4 shrink-0" aria-hidden="true" />{m.nmFormAuto()}
		</p>
	{:else if hint}
		<p
			class="mt-[0.35rem] flex items-center gap-[0.35rem] text-[0.8rem] leading-[1.4] text-muted"
			id="{id}-about"
		>
			{hint}
		</p>
	{/if}
</div>
