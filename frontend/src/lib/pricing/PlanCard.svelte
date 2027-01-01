<script lang="ts">
	/** One pass: what it is, how much of the wishes it covers, and the way to buy it. */
	import type { Snippet } from 'svelte';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconCheck from '~icons/lucide/check';
	import IconCrown from '~icons/lucide/crown';
	import IconSparkles from '~icons/lucide/sparkles';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { PLANS, type PaidPlan } from '#lib/plans.js';
	import { starsPerDay } from './planFit.js';

	let {
		plan,
		text,
		fits,
		current,
		covered = null,
		quiet = false,
		href,
		onbuy,
		children
	}: {
		plan: PaidPlan;
		text: string;
		/** The lowest pass that covers every wish. */
		fits: boolean;
		/** The pass the visitor has. */
		current: boolean;
		/** How many of the wishes it covers, once there are some. */
		covered?: { count: number; total: number; missing: string } | null;
		/** Not worth buying for this visitor, so the button steps back. */
		quiet?: boolean;
		href: string;
		onbuy: (event: MouseEvent) => void;
		children?: Snippet;
	} = $props();

	const name = $derived(plan === 'max' ? m.planMax() : m.planPro());
	const perDay = $derived(
		starsPerDay(plan).toLocaleString(localeState.value, { maximumFractionDigits: 1 })
	);
</script>

<article id={plan} class={['pass', fits && 'is-fit']} aria-labelledby="pass-{plan}">
	<header>
		{#if plan === 'max'}
			<IconCrown class="size-5 text-[var(--accent)]" aria-hidden="true" />
		{:else}
			<IconSparkles class="size-5 text-[var(--accent)]" aria-hidden="true" />
		{/if}
		<h3 id="pass-{plan}">{name}</h3>
		{#if current}
			<span class="flag">
				<IconCheck class="size-3.5" aria-hidden="true" />
				{m.currentPlan()}
			</span>
		{:else if fits}
			<span class="flag is-strong">{m.pricingFits()}</span>
		{/if}
	</header>
	<p class="text">{text}</p>
	{#if covered}
		<div class="covered">
			<span class="dots" aria-hidden="true">
				{#each { length: covered.total }, i (i)}
					<i class={i < covered.count ? 'is-in' : undefined}></i>
				{/each}
			</span>
			{m.pricingCovers({ count: covered.count, total: covered.total })}
			{#if covered.missing}<small>{covered.missing}</small>{/if}
		</div>
	{/if}
	<a
		{href}
		target="_blank"
		rel="noopener noreferrer"
		class={['buy', (quiet || (plan === 'pro' && !fits)) && 'is-quiet']}
		onclick={onbuy}
	>
		<span class="sr-only">{m.pricingGet({ plan: name })}:</span>
		<span class="tg-star" aria-hidden="true"></span>
		<span>{PLANS[plan].stars} / {m.perMonth()}</span>
		<IconArrowRight class="arrow ml-auto size-4.5" aria-hidden="true" />
	</a>
	<p class="per-day">{m.pricingPerDay({ stars: perDay })}</p>
	{@render children?.()}
</article>

<style>
	.pass {
		scroll-margin-top: calc(var(--site-header) + 1rem);
		border: 1px solid var(--line);
		border-radius: var(--card-radius);
		background: var(--card);
		padding: 1rem 1.1rem 0.9rem;
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease;
	}
	.pass.is-fit {
		border-color: var(--accent);
		box-shadow:
			0 0 0 1px var(--accent),
			0 14px 34px color-mix(in srgb, var(--accent) 18%, transparent);
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	h3 {
		font-size: 1.1875rem;
		font-weight: 800;
		color: var(--strong);
	}
	.flag {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		margin-left: auto;
		border-radius: 999px;
		background: var(--accent-soft);
		padding: 0.15rem 0.6rem;
		font-size: 0.75rem;
		font-weight: 800;
		color: var(--accent);
	}
	.flag.is-strong {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.text {
		margin-top: 0.35rem;
		font-size: 0.9375rem;
		line-height: 1.45;
		color: var(--ink);
	}
	.covered {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.15rem 0.5rem;
		margin-top: 0.55rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--strong);
	}
	.covered small {
		flex-basis: 100%;
		font-size: inherit;
		font-weight: 400;
		color: var(--muted);
	}
	.dots {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 3px;
	}
	.dots i {
		width: 0.55rem;
		height: 0.55rem;
		border: 1.5px solid color-mix(in srgb, var(--muted) 60%, transparent);
		border-radius: 50%;
		transition:
			background-color 180ms ease,
			border-color 180ms ease;
	}
	.dots .is-in {
		border-color: var(--accent);
		background: var(--accent);
	}
	.buy {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.875rem;
		margin-top: 0.8rem;
		border: 1px solid var(--accent);
		border-radius: 999px;
		background: var(--accent);
		padding: 0.4rem 1.1rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--accent-ink);
		transition:
			background-color 150ms ease,
			transform 150ms ease;
	}
	.buy:hover {
		background: color-mix(in srgb, var(--accent) 88%, var(--strong));
	}
	.buy.is-quiet {
		background: transparent;
		color: var(--accent);
	}
	.buy.is-quiet:hover {
		background: var(--accent-soft);
	}
	.buy:active {
		transform: scale(0.98);
	}
	.buy:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}
	.buy :global(.arrow) {
		transition: transform 150ms ease;
	}
	.buy:hover :global(.arrow) {
		transform: translateX(3px);
	}
	.per-day {
		margin-top: 0.4rem;
		font-size: 0.8125rem;
		text-align: center;
		color: var(--muted);
	}
	@media (prefers-reduced-motion: reduce) {
		.pass,
		.dots i,
		.buy,
		.buy :global(.arrow) {
			transition: none;
		}
		.buy:active,
		.buy:hover :global(.arrow) {
			transform: none;
		}
	}
</style>
