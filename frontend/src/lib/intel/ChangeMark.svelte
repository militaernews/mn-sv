<script lang="ts">
	/** How the last seven days compare with the weeks before. Neither direction is good or bad,
	 *  so both have the same colour. */
	import IconDown from '~icons/lucide/trending-down';
	import IconSame from '~icons/lucide/move-right';
	import IconUp from '~icons/lucide/trending-up';
	import { localeState } from '../locale.svelte.js';
	import { MEASURE_NOTE } from './labels.js';
	import { write } from './measures.js';

	let { value }: { value: number } = $props();
	const Icon = $derived(value >= 0.15 ? IconUp : value < -0.15 ? IconDown : IconSame);
</script>

<span class="change" title={MEASURE_NOTE.change()}>
	<Icon class="size-3.5" aria-hidden="true" />
	{write('change', value, localeState.value)}
</span>

<style>
	.change {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		font-size: 0.8rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
</style>
