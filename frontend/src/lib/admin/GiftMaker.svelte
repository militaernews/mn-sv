<script lang="ts">
	/** The form for a new gift code. Beside it stands the voucher it makes; once the code exists,
	 *  the voucher carries the link to hand on. */
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import { m } from '#lib/paraglide/messages.js';
	import ActionNotice from './ActionNotice.svelte';
	import GiftFields from './GiftFields.svelte';
	import GiftLinks from './GiftLinks.svelte';
	import GiftTicket from './GiftTicket.svelte';
	import { giftFields, termsOf, type GiftDraft } from './gifts.js';
	import type { AdminActionResult } from './section.js';
	import type { Sender, Steps } from './send.svelte.js';

	type Made = AdminActionResult & { code?: string; url?: string };

	let {
		codes,
		limit,
		result,
		start,
		named = '',
		sender,
		onmade
	}: {
		/** The codes that exist, as far as they are known here. */
		codes: readonly { code: string }[];
		/** App opens a Pro pass allows within 24 hours. */
		limit: number;
		/** The answer to this form, when there is one. */
		result: Made | null;
		/** What the fields start with. */
		start?: GiftDraft;
		/** A code of one's own to start with. */
		named?: string;
		sender: Sender;
		onmade: (code: string) => void;
	} = $props();

	let draft = $state(
		untrack((): GiftDraft => start ?? { kind: 'pro', days: 30, maxUses: 1, from: '', until: '' })
	);
	let code = $state(untrack(() => named));
	const own = $props.id();

	// A number that is being typed keeps the voucher as it was.
	let last = untrack(() => termsOf(draft)!);
	const terms = $derived.by(() => (last = termsOf(draft) ?? last));

	const taken = $derived(codes.some((one) => one.code === code));
	/** Capitals count, which people who type a code hardly expect. */
	const twin = $derived(
		taken ? undefined : codes.find((one) => one.code.toLowerCase() === code.toLowerCase())
	);

	/** The code that was made, for as long as the fields still describe it. */
	const typed = $derived(JSON.stringify([draft, code]));
	let made = $state.raw(untrack(() => (result?.ok ? { ...result, typed } : null)));
	const shown = $derived(made?.typed === typed ? made : null);

	const steps: Steps = {
		keep: true,
		ask: (sent) => {
			const now = termsOf(draft);
			if (!now) return false;
			for (const [name, value] of Object.entries(giftFields(code, now))) sent.set(name, value);
			return true;
		},
		done: (answer: Made) => {
			code = '';
			made = { ...answer, typed: JSON.stringify([draft, '']) };
			if (answer.code) onmade(answer.code);
		}
	};
</script>

<form
	method="POST"
	action="?/create"
	class="maker"
	aria-labelledby="create"
	use:enhance={sender.form('create', steps)}
>
	<div class="typed">
		<GiftFields bind:draft {limit} />
		<div>
			<label class="admin-field">
				<span>{m.adminGiftsCode()}</span>
				<input
					name="code"
					class="admin-input font-mono"
					pattern="[A-Za-z0-9_\-]{'{'}4,64{'}'}"
					maxlength="64"
					autocomplete="off"
					autocapitalize="none"
					spellcheck="false"
					placeholder="SUMMER-2026"
					bind:value={code}
					aria-describedby="{own}-code"
					aria-invalid={taken || undefined}
				/>
			</label>
			<p id="{own}-code" class={['hint', taken && 'is-problem']} aria-live="polite">
				{#if taken || twin}
					{const other = $derived(twin?.code ?? code)}
					{taken ? m.adminGiftTaken({ code }) : m.adminGiftTwin({ code: other })}
					<a href="/admin/gifts/{encodeURIComponent(other)}">{m.adminGiftOpen({ code: other })}</a>
				{:else}
					{m.adminGiftsCodeHint()}
				{/if}
			</p>
		</div>
	</div>

	<div class="result">
		<p class={['caption', shown && 'is-made']} role="status">
			{shown ? m.adminGiftsCreated() : m.adminGiftPreview()}
		</p>
		<GiftTicket {terms} code={shown?.code ?? (code || null)}>
			{#if shown?.code && shown.url}
				<GiftLinks code={shown.code} url={shown.url} />
				<a class="admin-link" href="/admin/gifts/{shown.code}">
					{m.adminGiftOpen({ code: shown.code })}
					<IconArrowRight class="size-3.5 shrink-0" aria-hidden="true" />
				</a>
			{/if}
		</GiftTicket>
		<button
			type="submit"
			class={shown ? 'admin-button-quiet' : 'admin-button'}
			disabled={sender.busy !== null || taken}
		>
			{sender.busy === 'create'
				? m.adminSaving()
				: shown
					? m.adminGiftAnother()
					: m.adminGiftsCreate()}
		</button>
		<ActionNotice result={result?.ok ? null : result} />
	</div>
</form>

<style>
	.maker {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.5rem;
	}
	.typed {
		display: grid;
		align-content: start;
		gap: 1.1rem;
	}
	.result {
		display: grid;
		min-width: 0;
		align-content: start;
		gap: 0.75rem;
	}
	.result > button {
		justify-self: start;
	}
	.caption {
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--muted);
	}
	.is-made {
		color: color-mix(in oklab, var(--color-success) 60%, var(--strong));
	}
	.hint {
		margin-top: 0.375rem;
		font-size: 0.8125rem;
		color: var(--muted);
	}
	.is-problem {
		color: color-mix(in oklab, var(--color-error) 70%, var(--strong));
	}
	.hint a {
		font-weight: 700;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	@media (width >= 64rem) {
		.maker {
			grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
		}
		.result {
			position: sticky;
			top: calc(var(--site-header, 4.5rem) + 1rem);
		}
	}
</style>
