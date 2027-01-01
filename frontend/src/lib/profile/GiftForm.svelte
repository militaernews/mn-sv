<script lang="ts">
	/** Takes a gift code or the whole link and says what it brought, or why it did not work. An
	 *  invite pasted here leads to its page: inside Telegram there is no address bar for it. */
	import { goto, refreshAll } from '$app/navigation';
	import IconCheck from '~icons/lucide/check';
	import IconGift from '~icons/lucide/gift';
	import IconLoader from '~icons/lucide/loader-circle';
	import IconWarning from '~icons/lucide/triangle-alert';
	import { inviteInLink } from '#lib/arrival/invite.js';
	import { formatDate } from '#lib/date.js';
	import { GIFT_PROBLEMS, giftCodeIn, redeemGift, type Gift, type GiftProblem } from '#lib/gift.js';
	import { formatDuration } from '#lib/limits.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { PRIMARY } from './buttons.js';
	import Pane from './Pane.svelte';

	let field = $state<HTMLInputElement>();
	let typed = $state('');
	let busy = $state(false);
	let problem = $state<GiftProblem | null>(null);
	let gift = $state<Gift | null>(null);

	async function redeem(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		gift = problem = null;
		const invite = inviteInLink(typed);
		if (invite) {
			await goto(`/invite/${invite}`);
			return;
		}
		const code = giftCodeIn(typed);
		if (!code) {
			problem = 'invalid';
			field?.focus();
			return;
		}
		busy = true;
		const result = await redeemGift(code);
		busy = false;
		gift = result.gift ?? null;
		problem = result.problem ?? null;
		if (!gift) return;
		typed = '';
		await refreshAll();
	}
</script>

<Pane id="gift-title" title={m.giftTitle()} icon={IconGift}>
	<form onsubmit={redeem}>
		<label for="gift-code" class="mt-2 block text-sm text-muted">{m.giftField()}</label>
		<div class="mt-[0.4rem] flex flex-wrap gap-2">
			<input
				id="gift-code"
				class="input h-auto min-h-11 min-w-0 flex-[1_1_11rem] rounded-[0.8rem] border-line bg-page-2 px-[0.85rem] text-base text-ink focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
				bind:this={field}
				bind:value={typed}
				oninput={() => (problem = null)}
				autocomplete="off"
				autocorrect="off"
				autocapitalize="none"
				spellcheck="false"
				enterkeyhint="go"
				aria-invalid={problem ? 'true' : undefined}
				aria-describedby="gift-answer"
			/>
			<button type="submit" class={PRIMARY} aria-busy={busy}>
				{#if busy}
					<IconLoader class="size-4.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
				{/if}
				{m.giftRedeem()}
			</button>
		</div>
		<div
			id="gift-answer"
			role={problem ? 'alert' : 'status'}
			aria-live={problem ? 'assertive' : 'polite'}
		>
			{#if gift}
				<p class="mt-3 flex gap-[0.6rem] text-sm">
					<IconCheck class="size-5 shrink-0 text-accent" aria-hidden="true" />
					<span>
						{#if gift.kind === 'reset'}
							<strong class="block text-strong">{m.giftResetDone()}</strong>
						{:else}
							<strong class="block text-strong">
								{m.giftGot({
									plan: gift.plan === 'max' || gift.kind === 'max' ? m.planMax() : m.planPro(),
									date: formatDate(gift.exp ?? 0)
								})}
							</strong>
							{m.giftAdded({ time: formatDuration(gift.days * 86_400_000, localeState.value) })}
						{/if}
					</span>
				</p>
			{:else if problem}
				<p class="mt-3 flex gap-[0.6rem] text-sm">
					<IconWarning
						class="size-5 shrink-0 text-[color:light-dark(color-mix(in_oklab,var(--color-error)_82%,black),color-mix(in_oklab,var(--color-error)_60%,white))]"
						aria-hidden="true"
					/>
					<span>
						<strong
							class="block text-[color:light-dark(color-mix(in_oklab,var(--color-error)_82%,black),color-mix(in_oklab,var(--color-error)_60%,white))]"
							>{GIFT_PROBLEMS[problem].title()}</strong
						>
						{GIFT_PROBLEMS[problem].help()}
					</span>
				</p>
			{/if}
		</div>
	</form>
</Pane>
