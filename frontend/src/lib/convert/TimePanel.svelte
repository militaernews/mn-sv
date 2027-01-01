<script lang="ts">
	/** A moment in every form people need it. Without a value it is a running clock. */
	import { localeState } from '../locale.svelte.js';
	import { m } from '../paraglide/messages.js';
	import Answer from './Answer.svelte';
	import CompareField from './CompareField.svelte';
	import ResultRows from './ResultRows.svelte';
	import WorldClocks from './WorldClocks.svelte';
	import { offsetAt, offsetText } from './cities.js';
	import { spanText } from './duration.js';
	import { ago, localStamp, readMoment, utcStamp, utcText } from './time.js';

	let {
		text = $bindable(),
		other = $bindable(),
		now
	}: { text: string; other: string; now: number } = $props();

	const moment = $derived(readMoment(text));
	const second = $derived(readMoment(other));
	const ms = $derived(moment?.ms ?? Math.floor(now / 1000) * 1000);
	const weekday = $derived(
		new Intl.DateTimeFormat(localeState.value, { weekday: 'long', timeZone: 'UTC' }).format(ms)
	);
	const rows = $derived([
		{ id: 'utc', label: m.convUtc(), value: utcText(ms) },
		{
			id: 'local',
			label: m.convYourTime(),
			value: `${localStamp(ms)} (${offsetText(offsetAt(ms))})`
		},
		{ id: 'iso', label: m.convIso(), value: new Date(ms).toISOString() },
		{ id: 'unix', label: m.convUnixS(), value: String(Math.floor(ms / 1000)) },
		{ id: 'ms', label: m.convUnixMs(), value: String(ms) }
	]);
	const gap = $derived(second ? second.ms - ms : 0);
</script>

<Answer
	big={utcStamp(ms)}
	unit="UTC"
	note="{weekday} · {moment ? ago(ms, now, localeState.value) : m.convNow()}"
/>
{#if !moment}
	<button
		type="button"
		class="min-h-11 justify-self-start rounded-full border border-line px-[1.1rem] text-[0.9rem] font-bold text-strong transition-[border-color,transform] duration-150 hover:border-accent hover:text-accent active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
		onclick={() => (text = String(Math.floor(Date.now() / 1000)))}
	>
		{m.convNowTake()}
	</button>
{/if}
<ResultRows {rows} />

{#if moment}
	<CompareField
		bind:value={other}
		label={m.convCompareTime()}
		readable={second !== null}
		onswap={() => ([text, other] = [other, text])}
	>
		{#if gap}
			<Answer
				big={spanText(gap / 1000, localeState.value)}
				note={gap > 0 ? m.convApartFirst() : m.convApartSecond()}
			/>
		{:else}
			<Answer big={m.convApartSame()} />
		{/if}
	</CompareField>
{/if}

<section class="border-t border-line pt-5" aria-labelledby="conv-world">
	<h3 id="conv-world" class="text-[1.05rem] font-extrabold text-strong">{m.convWorldTitle()}</h3>
	<p class="mt-[0.2rem] mb-4 text-[0.9rem] text-muted">{m.convWorldText()}</p>
	<WorldClocks {ms} />
</section>
