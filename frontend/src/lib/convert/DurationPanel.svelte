<script lang="ts">
	/** A length of time in words, as a clock and counted from now. */
	import { localeState } from '../locale.svelte.js';
	import { m } from '../paraglide/messages.js';
	import Answer from './Answer.svelte';
	import ResultRows from './ResultRows.svelte';
	import { clockText, parseDuration, spanText } from './duration.js';
	import { localStamp } from './time.js';

	let { text, now }: { text: string; now: number } = $props();

	const seconds = $derived(parseDuration(text));
	const UNITS = [
		['second', 1],
		['minute', 60],
		['hour', 3600],
		['day', 86_400]
	] as const;
	const total = $derived(
		UNITS.map(([unit, size]) =>
			new Intl.NumberFormat(localeState.value, {
				style: 'unit',
				unit,
				unitDisplay: 'long',
				maximumFractionDigits: 2
			}).format((seconds ?? 0) / size)
		)
	);
	/** Far future dates leave the calendar that computers know. */
	const stamp = (ms: number) => (Math.abs(ms) < 2.5e14 ? localStamp(ms) : null);
	const rows = $derived.by(() => {
		if (seconds === null) return [];
		const end = stamp(now + seconds * 1000);
		const start = stamp(now - seconds * 1000);
		return [
			{ id: 'clock', label: m.convClock(), value: clockText(seconds) },
			...total.map((value, index) => ({
				id: UNITS[index][0],
				label: index ? '' : m.convTotal(),
				value,
				copy: String(Math.round((seconds / UNITS[index][1]) * 1e4) / 1e4)
			})),
			...(end ? [{ id: 'end', label: m.convEndsAt(), value: end }] : []),
			...(start ? [{ id: 'start', label: m.convBeganAt(), value: start }] : [])
		];
	});
</script>

{#if seconds !== null}
	<Answer big={spanText(seconds, localeState.value)} />
	<ResultRows {rows} />
{/if}
