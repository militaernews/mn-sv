<script lang="ts">
	/** The daily limit as a row of blocks: full ones are left, and the one that comes back next
	 *  fills up while you watch. */
	import { formatDuration, type DailyLimit } from '#lib/limits.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';

	let {
		daily,
		onfree
	}: { daily: DailyLimit; /** The oldest use has just come back. */ onfree: () => void } = $props();

	const WINDOW = 86_400_000;

	let now = $state(Date.now());
	/** The server says how long it takes; from there on this page counts. */
	const freeAt = $derived(Date.now() + daily.resetInMs);
	const wait = $derived(Math.max(0, freeAt - now));
	const share = $derived(Math.min(1, Math.max(0, 1 - wait / WINDOW)));
	const ahead = $derived(Math.round(daily.projectedFraction * daily.limit));
	const left = $derived(m.profileUsesLeft({ left: daily.remaining, limit: daily.limit }));

	/** Only the browser knows the reader's clock. */
	let clock = $state('');
	$effect(() => {
		clock = new Intl.DateTimeFormat(localeState.value, { timeStyle: 'short' }).format(freeAt);
	});
	$effect(() => {
		if (!daily.used) return;
		const tick = setInterval(() => (now = Date.now()), 1000);
		// A second later than promised, so the server agrees.
		const done = setTimeout(onfree, daily.resetInMs + 1000);
		return () => {
			clearInterval(tick);
			clearTimeout(done);
		};
	});
</script>

<h3 id="uses-title" class="text-sm font-bold text-muted">{m.profileUsesToday()}</h3>
<p class="text-2xl font-extrabold tracking-[-0.02em] leading-[1.3] tabular-nums text-strong">
	{left}
</p>
<div
	class="my-[0.6rem] grid grid-cols-10 gap-[0.3rem]"
	role="meter"
	aria-labelledby="uses-title"
	aria-valuemin="0"
	aria-valuemax={daily.limit}
	aria-valuenow={daily.remaining}
	aria-valuetext={left}
>
	{#each { length: daily.limit }, i}
		<span
			class={[
				'relative h-[1.05rem] overflow-hidden rounded-[0.35rem] border',
				i < daily.remaining ? 'border-transparent bg-accent' : 'border-line bg-page-2',
				'motion-safe:animate-[blocks-in_260ms_cubic-bezier(0.22,1,0.36,1)_calc(var(--i)*14ms)_backwards]'
			]}
			style:--i={i}
		>
			{#if i === daily.remaining && daily.used}
				<i
					class="absolute inset-0 origin-left bg-[color-mix(in_srgb,var(--accent)_45%,transparent)] transition-[scale] duration-1000 ease-linear motion-reduce:transition-none"
					style:scale="{share} 1"
				></i>
			{/if}
		</span>
	{/each}
</div>
<p class="text-sm text-muted">
	{#if daily.used}
		{m.profileNextFree({ time: formatDuration(wait, localeState.value) })}{clock && ` (${clock})`}.
		{#if ahead < daily.remaining}{m.profileAhead({ count: ahead })}{/if}
	{:else}
		{m.profileAllFree({ limit: daily.limit })}
	{/if}
</p>

<style>
	@keyframes -global-blocks-in {
		from {
			opacity: 0;
			transform: scale(0.6);
		}
	}
</style>
