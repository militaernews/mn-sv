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
		/** The lowest pass that covers every wish. */ fits: boolean;
		/** The pass the visitor has. */ current: boolean;
		/** How many of the wishes it covers, once there are some. */
		covered?: { count: number; total: number; missing: string } | null;
		/** Not worth buying for this visitor, so the button steps back. */ quiet?: boolean;
		href: string;
		onbuy: (event: MouseEvent) => void;
		children?: Snippet;
	} = $props();

	const name = $derived(plan === 'max' ? m.planMax() : m.planPro());
	const perDay = $derived(
		starsPerDay(plan).toLocaleString(localeState.value, { maximumFractionDigits: 1 })
	);
	const stepBack = $derived(quiet || (plan === 'pro' && !fits));
</script>

<article
	id={plan}
	class={[
		'scroll-mt-[calc(var(--site-header)_+_1rem)] rounded-card border border-line bg-card px-[1.1rem] pt-4 pb-[0.9rem] transition-[border-color,box-shadow] duration-200 motion-reduce:transition-none',
		fits &&
			'border-accent shadow-[0_0_0_1px_var(--accent),0_14px_34px_color-mix(in_srgb,var(--accent)_18%,transparent)]'
	]}
	aria-labelledby="pass-{plan}"
>
	<header class="flex items-center gap-2">
		{#if plan === 'max'}
			<IconCrown class="size-5 text-accent" aria-hidden="true" />
		{:else}
			<IconSparkles class="size-5 text-accent" aria-hidden="true" />
		{/if}
		<h3 id="pass-{plan}" class="text-[1.1875rem] font-extrabold text-strong">{name}</h3>
		{#if current}
			<span
				class="ml-auto inline-flex items-center gap-1 rounded-full bg-accent-soft px-[0.6rem] py-[0.15rem] text-xs font-extrabold text-accent"
			>
				<IconCheck class="size-3.5" aria-hidden="true" />
				{m.currentPlan()}
			</span>
		{:else if fits}
			<span
				class="ml-auto inline-flex items-center gap-1 rounded-full bg-accent px-[0.6rem] py-[0.15rem] text-xs font-extrabold text-accent-ink"
				>{m.pricingFits()}</span
			>
		{/if}
	</header>
	<p class="mt-[0.35rem] text-[0.9375rem] leading-[1.45] text-ink">{text}</p>
	{#if covered}
		<div
			class="mt-[0.55rem] flex flex-wrap items-center gap-x-2 gap-y-[0.15rem] text-[0.8125rem] font-bold text-strong"
		>
			<span class="inline-flex flex-wrap gap-[3px]" aria-hidden="true">
				{#each { length: covered.total }, i (i)}
					<i
						class={[
							'size-[0.55rem] rounded-full border-[1.5px] transition-[background-color,border-color] duration-200 motion-reduce:transition-none',
							i < covered.count
								? 'border-accent bg-accent'
								: 'border-[color:color-mix(in_srgb,var(--muted)_60%,transparent)]'
						]}
					></i>
				{/each}
			</span>
			{m.pricingCovers({ count: covered.count, total: covered.total })}
			{#if covered.missing}<small class="flex-[1_0_100%] text-[0.8125rem] font-normal text-muted"
					>{covered.missing}</small
				>{/if}
		</div>
	{/if}
	<a
		{href}
		target="_blank"
		rel="noopener noreferrer"
		class={[
			'group btn mt-[0.8rem] h-auto min-h-[2.875rem] gap-2 rounded-full border border-accent px-[1.1rem] py-[0.4rem] font-extrabold tabular-nums shadow-none transition-[background-color,scale] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent motion-reduce:transition-none motion-reduce:active:scale-100',
			stepBack
				? 'bg-transparent text-accent hover:bg-accent-soft'
				: 'bg-accent text-accent-ink hover:bg-[color-mix(in_srgb,var(--accent)_88%,var(--strong))]'
		]}
		onclick={onbuy}
	>
		<span class="sr-only">{m.pricingGet({ plan: name })}:</span>
		<span
			class="tg-star inline-block h-[1.07em] w-[1em] align-[-0.12em] bg-current [mask:url('/img/telegram-star.svg')_center/contain_no-repeat] [-webkit-mask:url('/img/telegram-star.svg')_center/contain_no-repeat]"
			aria-hidden="true"
		></span>
		<span>{PLANS[plan].stars} / {m.perMonth()}</span>
		<IconArrowRight
			class="ml-auto size-4.5 transition-transform duration-150 group-hover:translate-x-[3px] motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
			aria-hidden="true"
		/>
	</a>
	<p class="mt-[0.4rem] text-center text-[0.8125rem] text-muted">
		{m.pricingPerDay({ stars: perDay })}
	</p>
	{@render children?.()}
</article>
