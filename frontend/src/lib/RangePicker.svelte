<script lang="ts">
	/** A row of time-window chips for a data view. */
	import { m } from '#lib/paraglide/messages.js';
	import type { Range } from '#lib/ranges.js';

	interface Props {
		value: Range;
		/** The windows this viewer may pick. */
		options: Range[];
		onchange?: (value: Range) => void;
	}
	let { value, options, onchange }: Props = $props();
	const label = (range: Range) => (range === 'all' ? m.rangeAll() : range);
</script>

<div class="join max-w-full overflow-x-auto" role="group" aria-label={m.rangeLabel()}>
	{#each options as option (option)}
		<button
			type="button"
			class="join-item btn whitespace-nowrap btn-xs"
			class:btn-primary={value === option}
			aria-pressed={value === option}
			onclick={() => onchange?.(option)}
		>
			{label(option)}
		</button>
	{/each}
</div>
