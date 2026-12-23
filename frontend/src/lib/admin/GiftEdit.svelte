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
	class="edit"
	aria-labelledby="edit"
	use:enhance={sender.form('update', steps())}
>
	<input type="hidden" name="code" value={gift.code} />
	<GiftFields bind:draft {limit} uses={draft.maxUses === gift.maxUses ? 0 : gift.uses} />

	{#if changes.length && terms}
		<dl class="changes" aria-label={m.adminGiftChanges()}>
			{#each changes as term (term)}
				<div>
					<dt>{NAMES[term]()}</dt>
					<dd>
						<s>{said(term, gift)}</s>
						<IconArrowRight class="size-3.5 shrink-0" aria-hidden="true" />
						<strong>{said(term, terms)}</strong>
					</dd>
				</div>
			{/each}
		</dl>
	{/if}

	<div class="flex flex-wrap items-center gap-2">
		<button
			type="submit"
			class="admin-button"
			disabled={sender.busy !== null || (browser && !changes.length)}
		>
			{sender.busy === 'update' ? m.adminSaving() : m.adminGiftsSave()}
		</button>
		{#if changes.length}
			<button type="button" class="admin-button-quiet" onclick={() => (draft = draftOf(gift))}>
				{m.adminGiftDiscard()}
			</button>
		{/if}
	</div>
</form>

<style>
	.edit {
		display: grid;
		gap: 1.1rem;
	}
	.changes {
		display: grid;
		gap: 0.375rem;
		border-radius: 0.875rem;
		background: var(--bg-2);
		padding: 0.75rem 0.875rem;
		font-size: 0.8125rem;
		transition:
			opacity 180ms ease,
			transform 180ms ease;
	}
	@starting-style {
		.changes {
			opacity: 0;
			transform: translateY(-0.25rem);
		}
	}
	.changes div {
		display: flex;
		flex-wrap: wrap;
		gap: 0.125rem 0.75rem;
	}
	dt {
		flex: 1 1 8rem;
		color: var(--muted);
	}
	dd {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.125rem 0.5rem;
		color: var(--muted);
	}
	dd strong {
		color: var(--strong);
	}
	@media (prefers-reduced-motion: reduce) {
		.changes {
			transition: none;
		}
	}
</style>
