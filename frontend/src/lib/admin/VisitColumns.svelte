<script lang="ts">
	/** The checks of this visit as small columns, the newest on the right. A check without an
	 *  answer fills its whole column in the error colour. Decoration beside the numbers. */
	import type { Sample } from './visit.js';

	let {
		samples,
		slots = 30,
		top
	}: {
		samples: Sample[];
		/** Room for this many checks; free places show how the row fills up. */
		slots?: number;
		/** The value of a full column; the largest one without it. */
		top?: number;
	} = $props();

	const last = $derived(samples.slice(-slots));
	const most = $derived(top ?? Math.max(1, ...last.map(({ value }) => value ?? 0)));
	const free = $derived(slots - last.length);
</script>

<svg viewBox="0 0 {slots * 4} 24" preserveAspectRatio="none" aria-hidden="true">
	{#each { length: free } as _, index (index)}
		<rect class="free" x={index * 4 + 0.5} y="22" width="3" height="2" />
	{/each}
	{#each last as { at, value }, index (at)}
		{const height = $derived(value === null ? 24 : Math.max(2, (value / most) * 24))}
		<rect
			class={{ down: value === null }}
			x={(free + index) * 4 + 0.5}
			y={24 - height}
			width="3"
			{height}
		/>
	{/each}
</svg>

<style>
	svg {
		display: block;
		width: 7.5rem;
		height: 1.5rem;
	}
	rect {
		fill: var(--accent);
	}
	.free {
		fill: var(--line);
	}
	.down {
		fill: var(--color-error);
	}
</style>
