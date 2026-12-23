<script lang="ts">
	/** A number of days: the usual ones as buttons, any other in the field, and the day it ends. */
	import { formatDate } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import { daysText } from './labels.js';
	import PresetField from './PresetField.svelte';

	let {
		value = $bindable(),
		name = 'days',
		label,
		presets,
		max = 90,
		from
	}: {
		value: number | null | undefined;
		name?: string;
		label: string;
		presets: readonly number[];
		max?: number;
		/** Counts from this moment; without it no date is shown. */
		from?: number;
	} = $props();

	const until = $derived(
		from && value && value > 0 && value <= max ? from + value * 86_400_000 : null
	);
</script>

<PresetField
	bind:value
	{name}
	{label}
	{max}
	presets={presets.map((days) => ({ value: days, label: daysText(days) }))}
	note={until ? m.adminDaysUntil({ date: formatDate(until) }) : undefined}
/>
