<script lang="ts">
	/** A gift code as the voucher it is: what it gives, to how many people and when. */
	import type { Snippet } from 'svelte';
	import IconCalendarClock from '~icons/lucide/calendar-clock';
	import IconRotateCcw from '~icons/lucide/rotate-ccw';
	import IconUsersRound from '~icons/lucide/users-round';
	import { formatDateTime } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { GiftTerms } from './gifts.js';
	import { giftName } from './labels.js';

	let {
		terms,
		code,
		over = false,
		children
	}: {
		terms: GiftTerms;
		/** Null while it is not known: the server draws a random one. */
		code: string | null;
		/** It cannot be claimed any more. */
		over?: boolean;
		/** What can be done with it. */
		children?: Snippet;
	} = $props();

	const locale = $derived(localeState.value);
	/** "30" and "days" apart, in the form the language needs. */
	const parts = $derived(
		new Intl.NumberFormat(locale, { style: 'unit', unit: 'day', unitDisplay: 'long' })
			.formatToParts(terms.days)
			.reduce(
				(text, { type, value }) =>
					type === 'integer'
						? { ...text, number: text.number + value }
						: type === 'unit'
							? { ...text, unit: value }
							: text,
				{ number: '', unit: '' }
			)
	);
	const who = $derived(
		terms.maxUses === 0
			? m.adminGiftForAll()
			: terms.maxUses === 1
				? m.adminGiftForOne()
				: m.adminGiftForSome({ count: full(terms.maxUses, locale) })
	);
	const when = $derived.by(() => {
		const [from, until] = [terms.validFrom, terms.validUntil].map((at) => formatDateTime(at));
		if (from && until) return m.adminGiftBetween({ from, until });
		if (from) return m.adminGiftFrom({ date: from });
		return until ? m.adminGiftUntil({ date: until }) : m.adminGiftAtOnce();
	});
</script>

<div
	class={[
		'grid grid-cols-[7rem_minmax(0,1fr)] rounded-[1.1rem] border border-[var(--edge)] bg-[var(--paper)] max-[24rem]:grid-cols-[5.75rem_minmax(0,1fr)] max-[22rem]:grid-cols-[minmax(0,1fr)]',
		over
			? '[--paper:var(--bg-2)] [--edge:var(--line)]'
			: '[--paper:color-mix(in_oklab,var(--accent)_8%,var(--card))] [--edge:color-mix(in_oklab,var(--accent)_38%,var(--line))]'
	]}
>
	<p
		class="relative grid place-content-center border-r-2 border-dashed border-[var(--edge)] px-2 py-4 text-center text-sm font-bold text-strong before:absolute before:top-[-1px] before:right-[calc(-0.55rem_-_1px)] before:h-[0.55rem] before:w-[1.1rem] before:rounded-b-[1rem] before:border before:border-[var(--edge)] before:border-t-card before:bg-card before:content-[''] after:absolute after:right-[calc(-0.55rem_-_1px)] after:bottom-[-1px] after:h-[0.55rem] after:w-[1.1rem] after:rounded-t-[1rem] after:border after:border-[var(--edge)] after:border-b-card after:bg-card after:content-[''] max-[22rem]:border-r-0 max-[22rem]:border-b-2 max-[22rem]:px-5 max-[22rem]:py-3 max-[22rem]:before:top-auto max-[22rem]:before:right-auto max-[22rem]:before:bottom-[calc(-0.55rem_-_1px)] max-[22rem]:before:left-[-1px] max-[22rem]:before:h-[1.1rem] max-[22rem]:before:w-[0.55rem] max-[22rem]:before:rounded-[0_1rem_1rem_0] max-[22rem]:before:border-[var(--edge)] max-[22rem]:before:border-t-[var(--edge)] max-[22rem]:before:border-l-card max-[22rem]:after:right-[-1px] max-[22rem]:after:bottom-[calc(-0.55rem_-_1px)] max-[22rem]:after:h-[1.1rem] max-[22rem]:after:w-[0.55rem] max-[22rem]:after:rounded-[1rem_0_0_1rem] max-[22rem]:after:border-[var(--edge)] max-[22rem]:after:border-b-[var(--edge)] max-[22rem]:after:border-r-card"
	>
		{#key `${terms.kind} ${terms.days}`}
			<span class="motion-safe:animate-[gift-change_200ms_ease-out]">
				{#if terms.kind === 'reset'}
					<IconRotateCcw class="mx-auto size-8" aria-hidden="true" />
				{:else}
					<strong
						class={[
							'block text-[2.5rem] leading-none font-extrabold tabular-nums',
							over ? 'text-muted' : 'text-accent'
						]}>{parts.number}</strong
					>
					{parts.unit}
				{/if}
				<span class="mt-1 block text-xs text-muted">{giftName(terms.kind)}</span>
			</span>
		{/key}
	</p>
	<div
		class="grid min-w-0 grid-cols-[minmax(0,1fr)] content-center gap-1.5 py-4 pr-4 pl-5 text-[0.8125rem] leading-[1.4] text-ink"
	>
		{#if code}
			<code class="text-[1.125rem] font-extrabold [overflow-wrap:anywhere] text-strong">{code}</code
			>
		{:else}
			<span class="text-[0.9375rem] font-extrabold [overflow-wrap:anywhere] text-muted"
				>{m.adminGiftRandom()}</span
			>
		{/if}
		<p class="flex gap-2 [&_svg]:text-muted">
			<IconUsersRound class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
			{who}
		</p>
		<p class="flex gap-2 [&_svg]:text-muted">
			<IconCalendarClock class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
			{when}
		</p>
		{@render children?.()}
	</div>
</div>

<style>
	@keyframes -global-gift-change {
		from {
			opacity: 0;
			transform: scale(0.92);
		}
	}
</style>
