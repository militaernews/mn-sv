<script lang="ts">
	/** Changes what a code gives from now on. It says what is about to change before it is saved. */
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { browser } from '$app/env';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import { formatDateTime } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import GiftFields from './GiftFields.svelte';
	import {
		changedTerms,
		draftOf,
		giftFields,
		termsOf,
		type GiftCode,
		type GiftTerms,
		type Term
	} from './gifts.js';
	import { daysText, giftName } from './labels.js';
	import type { Sender } from './send.svelte.js';

	let {
		gift,
		limit,
		sender,
		onsaved
	}: {
		gift: GiftCode;
		/** App opens a Pro pass allows within 24 hours. */
		limit: number;
		sender: Sender;
		/** Gets the terms from before the change. */
		onsaved: (before: GiftTerms) => void;
	} = $props();

	let draft = $state(untrack(() => draftOf(gift)));
	const terms = $derived(termsOf(draft, gift));
	const changes = $derived(terms ? changedTerms(gift, terms) : []);

	const NAMES: Record<Term, () => string> = {
		kind: m.adminGiftsKind,
		days: m.adminGiftsDays,
		maxUses: m.adminGiftsMaxUses,
		validFrom: m.adminGiftStart,
		validUntil: m.adminGiftEnd
	};
	function said(term: Term, of: GiftTerms): string {
		if (term === 'kind') return giftName(of.kind);
		if (term === 'days') return daysText(of.days);
		if (term === 'maxUses')
			return of.maxUses ? full(of.maxUses, localeState.value) : m.adminGiftsUnlimited();
		return (
			formatDateTime(of[term]) || (term === 'validFrom' ? m.adminGiftNow() : m.adminGiftNoEnd())
		);
	}

	const steps = () => {
		let before: GiftTerms;
		return {
			keep: true,
			ask: (sent: FormData) => {
				if (!terms || !changes.length) return false;
				before = { ...gift };
				for (const [name, value] of Object.entries(giftFields(gift.code, terms)))
					sent.set(name, value);
				return true;
			},
			done: () => onsaved(before)
		};
	};
</script>

<form
	method="POST"
	action="?/update"
	class="grid gap-[1.1rem]"
	aria-labelledby="edit"
	use:enhance={sender.form('update', steps())}
>
	<input type="hidden" name="code" value={gift.code} />
	<GiftFields bind:draft {limit} uses={draft.maxUses === gift.maxUses ? 0 : gift.uses} />

	{#if changes.length && terms}
		<dl
			class="grid gap-1.5 rounded-[0.875rem] bg-page-2 px-3.5 py-3 text-[0.8125rem] transition-[opacity,transform] duration-[180ms] ease-[ease] starting:-translate-y-1 starting:opacity-0 motion-reduce:transition-none"
			aria-label={m.adminGiftChanges()}
		>
			{#each changes as term (term)}
				<div class="flex flex-wrap gap-x-3 gap-y-0.5">
					<dt class="grow basis-32 text-muted">{NAMES[term]()}</dt>
					<dd class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-muted">
						<s>{said(term, gift)}</s>
						<IconArrowRight class="size-3.5 shrink-0" aria-hidden="true" />
						<strong class="text-strong">{said(term, terms)}</strong>
					</dd>
				</div>
			{/each}
		</dl>
	{/if}

	<div class="flex flex-wrap items-center gap-2">
		<button
			type="submit"
			class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
			disabled={sender.busy !== null || (browser && !changes.length)}
		>
			{sender.busy === 'update' ? m.adminSaving() : m.adminGiftsSave()}
		</button>
		{#if changes.length}
			<button
				type="button"
				class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
				onclick={() => (draft = draftOf(gift))}
			>
				{m.adminGiftDiscard()}
			</button>
		{/if}
	</div>
</form>
