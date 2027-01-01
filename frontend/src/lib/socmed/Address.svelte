<script lang="ts">
	/** An address in readable form. What the reader typed stands out, and so does what is
	 *  still missing. */
	import type { AddressPart } from './address.js';

	let { parts, full = false }: { parts: AddressPart[]; full?: boolean } = $props();
</script>

<span
	class={[
		'overflow-hidden [font-family:var(--font-mono,ui-monospace,monospace)] text-[0.78rem] leading-[1.55] [overflow-wrap:anywhere] text-muted',
		full ? 'block' : 'line-clamp-2 [line-clamp:2]'
	]}
	translate="no"
>
	{#each parts as part, index (index)}<span
			class={part.kind === 'host'
				? 'font-semibold text-ink'
				: part.kind === 'value'
					? 'rounded-[0.3rem] bg-accent-soft px-1 py-[0.05rem] font-bold text-accent [box-decoration-break:clone] [-webkit-box-decoration-break:clone]'
					: part.kind === 'gap'
						? 'border-b border-dashed border-current [font-family:var(--font-sans,inherit)] italic'
						: undefined}>{part.text}</span
		>{/each}
</span>
