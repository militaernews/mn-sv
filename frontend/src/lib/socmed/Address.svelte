<script lang="ts">
	/** An address in readable form. What the reader typed stands out, and so does what is
	 *  still missing. */
	import type { AddressPart } from './address.js';

	let { parts, full = false }: { parts: AddressPart[]; full?: boolean } = $props();
</script>

<span class={['address', full && 'is-full']} translate="no">
	{#each parts as part, index (index)}<span class={part.kind}>{part.text}</span>{/each}
</span>

<style>
	.address {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		font-family: var(--font-mono, ui-monospace, monospace);
		font-size: 0.78rem;
		line-height: 1.55;
		overflow-wrap: anywhere;
		color: var(--muted);
	}
	.is-full {
		display: block;
	}
	.host {
		color: var(--ink);
		font-weight: 600;
	}
	.value {
		border-radius: 0.3rem;
		background: var(--accent-soft);
		padding: 0.05rem 0.25rem;
		font-weight: 700;
		color: var(--accent);
		box-decoration-break: clone;
		-webkit-box-decoration-break: clone;
	}
	.gap {
		border-bottom: 1px dashed currentColor;
		font-family: var(--font-sans, inherit);
		font-style: italic;
	}
</style>
