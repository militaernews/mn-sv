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
	<button type="button" class="take" onclick={() => (text = String(Math.floor(Date.now() / 1000)))}>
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

<section class="world" aria-labelledby="conv-world">
	<h3 id="conv-world">{m.convWorldTitle()}</h3>
	<p>{m.convWorldText()}</p>
	<WorldClocks {ms} />
</section>

<style>
	.take {
		justify-self: start;
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 1.1rem;
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			transform 150ms ease;
	}
	.take:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.take:active {
		transform: scale(0.97);
	}
	.world {
		border-top: 1px solid var(--line);
		padding-top: 1.25rem;
	}
	h3 {
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	.world p {
		margin: 0.2rem 0 1rem;
		font-size: 0.9rem;
		color: var(--muted);
	}
	@media (prefers-reduced-motion: reduce) {
		.take {
			transition: none;
		}
		.take:active {
			transform: none;
		}
	}
</style>
