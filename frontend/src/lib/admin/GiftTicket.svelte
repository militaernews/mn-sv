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

<div class={['ticket', over && 'is-over']}>
	<p class="stub">
		{#key `${terms.kind} ${terms.days}`}
			<span class="gives">
				{#if terms.kind === 'reset'}
					<IconRotateCcw class="mx-auto size-8" aria-hidden="true" />
				{:else}
					<strong>{parts.number}</strong>
					{parts.unit}
				{/if}
				<span class="what">{giftName(terms.kind)}</span>
			</span>
		{/key}
	</p>
	<div class="body">
		{#if code}
			<code class="code">{code}</code>
		{:else}
			<span class="code is-random">{m.adminGiftRandom()}</span>
		{/if}
		<p>
			<IconUsersRound class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
			{who}
		</p>
		<p>
			<IconCalendarClock class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
			{when}
		</p>
		{@render children?.()}
	</div>
</div>

<style>
	.ticket {
		--paper: color-mix(in oklab, var(--accent) 8%, var(--card));
		--edge: color-mix(in oklab, var(--accent) 38%, var(--line));
		display: grid;
		grid-template-columns: 7rem minmax(0, 1fr);
		border: 1px solid var(--edge);
		border-radius: 1.1rem;
		background: var(--paper);
	}
	.is-over {
		--paper: var(--bg-2);
		--edge: var(--line);
	}
	.stub {
		position: relative;
		display: grid;
		place-content: center;
		border-right: 2px dashed var(--edge);
		padding: 1rem 0.5rem;
		text-align: center;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
	}
	/* The two notches where the voucher would be torn. */
	.stub::before,
	.stub::after {
		content: '';
		position: absolute;
		right: calc(-0.55rem - 1px);
		width: 1.1rem;
		height: 0.55rem;
		border: 1px solid var(--edge);
		background: var(--card);
	}
	.stub::before {
		top: -1px;
		border-top-color: var(--card);
		border-radius: 0 0 1rem 1rem;
	}
	.stub::after {
		bottom: -1px;
		border-bottom-color: var(--card);
		border-radius: 1rem 1rem 0 0;
	}
	.gives {
		animation: change 200ms ease-out;
	}
	@keyframes change {
		from {
			opacity: 0;
			transform: scale(0.92);
		}
	}
	.gives strong {
		display: block;
		font-size: 2.5rem;
		line-height: 1;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--accent);
	}
	.is-over .gives strong {
		color: var(--muted);
	}
	.what {
		display: block;
		margin-top: 0.25rem;
		font-size: 0.75rem;
		color: var(--muted);
	}
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		min-width: 0;
		align-content: center;
		gap: 0.375rem;
		padding: 1rem 1rem 1rem 1.25rem;
		font-size: 0.8125rem;
		line-height: 1.4;
		color: var(--ink);
	}
	.body p {
		display: flex;
		gap: 0.5rem;
	}
	.body p :global(svg) {
		color: var(--muted);
	}
	.code {
		font-size: 1.125rem;
		font-weight: 800;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	.is-random {
		font-size: 0.9375rem;
		color: var(--muted);
	}
	@media (width < 24rem) {
		.ticket {
			grid-template-columns: 5.75rem minmax(0, 1fr);
		}
	}
	/* Too narrow for two parts side by side: torn across instead. */
	@media (width < 22rem) {
		.ticket {
			grid-template-columns: minmax(0, 1fr);
		}
		.stub {
			border-right: 0;
			border-bottom: 2px dashed var(--edge);
			padding: 0.75rem 1.25rem;
		}
		.stub::before,
		.stub::after {
			top: auto;
			bottom: calc(-0.55rem - 1px);
			width: 0.55rem;
			height: 1.1rem;
			border-color: var(--edge);
		}
		.stub::before {
			right: auto;
			left: -1px;
			border-left-color: var(--card);
			border-radius: 0 1rem 1rem 0;
		}
		.stub::after {
			right: -1px;
			border-right-color: var(--card);
			border-radius: 1rem 0 0 1rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.gives {
			animation: none;
		}
	}
</style>
