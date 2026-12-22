<script lang="ts">
	/** Posts of four weeks as small columns; the last one stands for the past seven days. */
	import { localeState } from '../locale.svelte.js';
	import { full } from '../newsmix/format.js';
	import { m } from '../paraglide/messages.js';

	let { weeks }: { weeks: number[] } = $props();

	const most = $derived(Math.max(1, ...weeks));
	const text = $derived(weeks.map((week) => full(week, localeState.value)).join(', '));
</script>

<span class="weeks" role="img" aria-label="{m.intelPerWeek()}: {text}" title={m.intelPerWeek()}>
	{#each weeks as week, index (index)}
		<span style:height="{Math.max(8, (week / most) * 100)}%"></span>
	{/each}
</span>

<style>
	.weeks {
		display: inline-flex;
		width: 2.6rem;
		height: 1.6rem;
		flex: none;
		align-items: flex-end;
		gap: 2px;
	}
	.weeks span {
		flex: 1;
		border-radius: 2px 2px 0 0;
		background: color-mix(in oklab, var(--accent) 38%, var(--card));
		transition: height 300ms ease;
	}
	.weeks span:last-child {
		background: var(--accent);
	}
	@media (prefers-reduced-motion: reduce) {
		.weeks span {
			transition: none;
		}
	}
</style>
