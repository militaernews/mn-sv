<script lang="ts">
	/** Posts of four weeks as small columns; the last one stands for the past seven days. */
	import { localeState } from '../locale.svelte.js';
	import { full } from '../newsmix/format.js';
	import { m } from '../paraglide/messages.js';

	let { weeks }: { weeks: number[] } = $props();

	const most = $derived(Math.max(1, ...weeks));
	const text = $derived(weeks.map((week) => full(week, localeState.value)).join(', '));
</script>

<span
	class="inline-flex h-[1.6rem] w-[2.6rem] flex-none items-end gap-[2px]"
	role="img"
	aria-label="{m.intelPerWeek()}: {text}"
	title={m.intelPerWeek()}
>
	{#each weeks as week, index (index)}
		<span
			class={[
				'flex-1 rounded-t-[2px] [transition:height_300ms_ease] motion-reduce:transition-none',
				index === weeks.length - 1
					? 'bg-accent'
					: 'bg-[color-mix(in_oklab,var(--accent)_38%,var(--card))]'
			]}
			style:height="{Math.max(8, (week / most) * 100)}%"
		></span>
	{/each}
</span>
