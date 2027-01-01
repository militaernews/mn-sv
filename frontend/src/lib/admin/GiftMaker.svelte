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
	class="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]"
	aria-labelledby="create"
	use:enhance={sender.form('create', steps)}
>
	<div class="grid content-start gap-[1.1rem]">
		<GiftFields bind:draft {limit} />
		<div>
			<label class="block text-[0.8125rem]">
				<span class="mb-1 block font-bold text-strong">{m.adminGiftsCode()}</span>
				<input
					name="code"
					class="w-full min-h-11 rounded-xl border border-line bg-page-2 px-3 py-2 font-mono text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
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
			<p
				id="{own}-code"
				class={[
					'mt-1.5 text-[0.8125rem]',
					taken ? 'text-[color-mix(in_oklab,var(--color-error)_70%,var(--strong))]' : 'text-muted'
				]}
				aria-live="polite"
			>
				{#if taken || twin}
					{const other = $derived(twin?.code ?? code)}
					{taken ? m.adminGiftTaken({ code }) : m.adminGiftTwin({ code: other })}
					<a
						class="font-bold underline underline-offset-[3px]"
						href="/admin/gifts/{encodeURIComponent(other)}">{m.adminGiftOpen({ code: other })}</a
					>
				{:else}
					{m.adminGiftsCodeHint()}
				{/if}
			</p>
		</div>
	</div>

	<div class="grid min-w-0 content-start gap-3 lg:sticky lg:top-[calc(var(--site-header)_+_1rem)]">
		<p
			class={[
				'text-[0.8125rem] font-bold',
				shown ? 'text-[color-mix(in_oklab,var(--color-success)_60%,var(--strong))]' : 'text-muted'
			]}
			role="status"
		>
			{shown ? m.adminGiftsCreated() : m.adminGiftPreview()}
		</p>
		<GiftTicket {terms} code={shown?.code ?? (code || null)}>
			{#if shown?.code && shown.url}
				<GiftLinks code={shown.code} url={shown.url} />
				<a
					class="inline-flex min-h-11 items-center gap-1 -my-2.5 text-[0.8125rem] font-bold text-accent whitespace-nowrap hover:underline hover:underline-offset-[3px]"
					href="/admin/gifts/{shown.code}"
				>
					{m.adminGiftOpen({ code: shown.code })}
					<IconArrowRight class="size-3.5 shrink-0" aria-hidden="true" />
				</a>
			{/if}
		</GiftTicket>
		<button
			type="submit"
			class={shown
				? 'btn h-auto min-h-11 justify-self-start rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55'
				: 'btn btn-primary h-auto min-h-11 justify-self-start rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55'}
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
