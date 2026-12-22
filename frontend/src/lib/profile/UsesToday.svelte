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

<h3 id="uses-title">{m.profileUsesToday()}</h3>
<p class="left">{left}</p>
<div
	class="blocks"
	role="meter"
	aria-labelledby="uses-title"
	aria-valuemin="0"
	aria-valuemax={daily.limit}
	aria-valuenow={daily.remaining}
	aria-valuetext={left}
>
	{#each { length: daily.limit }, i}
		<span class={i < daily.remaining ? 'is-left' : undefined} style:--i={i}>
			{#if i === daily.remaining && daily.used}<i style:scale="{share} 1"></i>{/if}
		</span>
	{/each}
</div>
<p class="more">
	{#if daily.used}
		{m.profileNextFree({ time: formatDuration(wait, localeState.value) })}{clock && ` (${clock})`}.
		{#if ahead < daily.remaining}{m.profileAhead({ count: ahead })}{/if}
	{:else}
		{m.profileAllFree({ limit: daily.limit })}
	{/if}
</p>

<style>
	h3 {
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--muted);
	}
	.left {
		font-size: 1.5rem;
		font-weight: 800;
		letter-spacing: -0.02em;
		line-height: 1.3;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.blocks {
		display: grid;
		grid-template-columns: repeat(10, minmax(0, 1fr));
		gap: 0.3rem;
		margin-block: 0.6rem 0.75rem;
	}
	.blocks span {
		position: relative;
		overflow: hidden;
		height: 1.05rem;
		border: 1px solid var(--line);
		border-radius: 0.35rem;
		background: var(--bg-2);
		animation: arrive 260ms cubic-bezier(0.22, 1, 0.36, 1) calc(var(--i) * 14ms) backwards;
	}
	.blocks .is-left {
		border-color: transparent;
		background: var(--accent);
	}
	.blocks i {
		position: absolute;
		inset: 0;
		background: color-mix(in srgb, var(--accent) 45%, transparent);
		transform-origin: left;
		transition: scale 1s linear;
	}
	.more {
		font-size: 0.875rem;
		color: var(--muted);
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: scale(0.6);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.blocks span {
			animation: none;
		}
		.blocks i {
			transition: none;
		}
	}
</style>
