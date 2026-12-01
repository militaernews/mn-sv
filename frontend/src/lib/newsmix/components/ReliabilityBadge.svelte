<script lang="ts">
	/** Compact reliability line: the editorial score plus measured signals,
	 * each labelled so they are never confused. */
	import { m } from '#lib/paraglide/messages.js';
	import { score, scoreColor } from '#lib/newsmix/reliability.js';

	let {
		value,
		corroborated,
		original = null
	}: { value: number | null; corroborated: number | null; original?: number | null } = $props();
	const rating = $derived(score(value));
</script>

<div class="flex flex-wrap items-center gap-2 text-xs">
	{#if rating}
		<span class="badge gap-1.5 badge-sm" title={m.nmReliabilityEditorial()}>
			<span class="size-2 rounded-full" style:background={scoreColor(rating)}></span>
			{m.nmReliability()}: {rating}/5
		</span>
	{:else}
		<span class="badge badge-ghost badge-sm">{m.nmReliability()}: {m.nmReliabilityUnrated()}</span>
	{/if}
	{#if corroborated != null}
		<span class="badge badge-ghost badge-sm" title={m.nmSignalCorroboratedHint()}>
			{m.nmSignalCorroborated()}: {corroborated}%
		</span>
	{/if}
	{#if original != null}
		<span class="badge badge-ghost badge-sm" title={m.nmSignalOriginalHint()}>
			{m.nmSignalOriginal()}: {original}%
		</span>
	{/if}
</div>
