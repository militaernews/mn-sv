<script lang="ts">
	/** Takes a gift code or the whole link and says what it brought, or why it did not work. An
	 *  invite pasted here leads to its page: inside Telegram there is no address bar for it. */
	import { goto, refreshAll } from '$app/navigation';
	import IconCheck from '~icons/lucide/check';
	import IconGift from '~icons/lucide/gift';
	import IconInfo from '~icons/lucide/info';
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

	/** The running pass and its end in milliseconds. */
	let { plan, exp }: { plan: string; exp: number } = $props();
	/** What a Pro gift would turn into Pro. */
	const replaced = $derived(
		{ max: m.planMax, editor: m.profileRoleEditor }[plan as 'max' | 'editor']
	);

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
		<label for="gift-code">{m.giftField()}</label>
		<div class="row">
			<input
				id="gift-code"
				bind:this={field}
				bind:value={typed}
				oninput={() => (problem = null)}
				autocomplete="off"
				autocorrect="off"
				autocapitalize="none"
				spellcheck="false"
				enterkeyhint="go"
				aria-invalid={problem === 'invalid' || undefined}
				aria-describedby="gift-answer"
			/>
			<button type="submit" class={PRIMARY} aria-busy={busy}>
				{#if busy}
					<IconLoader class="size-4.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
				{/if}
				{m.giftRedeem()}
			</button>
		</div>
		<div id="gift-answer" role="status">
			{#if gift}
				<p class="answer is-good">
					<IconCheck class="size-5" aria-hidden="true" />
					<span>
						{#if gift.kind === 'reset'}
							<strong>{m.giftResetDone()}</strong>
						{:else}
							<strong>
								{m.giftGot({
									plan: gift.kind === 'max' ? m.planMax() : m.planPro(),
									date: formatDate(gift.exp ?? 0)
								})}
							</strong>
							{m.giftAdded({ time: formatDuration(gift.days * 86_400_000, localeState.value) })}
						{/if}
					</span>
				</p>
			{:else if problem}
				<p class="answer">
					<IconWarning class="size-5" aria-hidden="true" />
					<span>
						<strong>{GIFT_PROBLEMS[problem].title()}</strong>
						{GIFT_PROBLEMS[problem].help()}
					</span>
				</p>
			{:else if replaced && typed.trim()}
				<p class="answer is-hint">
					<IconInfo class="size-5" aria-hidden="true" />
					{m.giftReplaces({ plan: replaced(), date: formatDate(exp) })}
				</p>
			{/if}
		</div>
	</form>
</Pane>

<style>
	label {
		display: block;
		margin-top: 0.5rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.4rem;
	}
	input {
		flex: 1 1 11rem;
		min-width: 0;
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: var(--bg-2);
		padding-inline: 0.85rem;
		font-size: 1rem;
		color: var(--ink);
	}
	input:focus-visible {
		border-color: var(--accent);
		outline: 2px solid var(--ring);
	}
	.answer {
		--tone: light-dark(
			color-mix(in oklab, var(--color-error) 82%, black),
			color-mix(in oklab, var(--color-error) 60%, white)
		);
		display: flex;
		gap: 0.6rem;
		margin-top: 0.75rem;
		font-size: 0.875rem;
	}
	.is-good,
	.is-hint {
		--tone: var(--accent);
	}
	.answer :global(svg) {
		flex: none;
		color: var(--tone);
	}
	strong {
		display: block;
		color: var(--tone);
	}
	.is-good strong {
		color: var(--strong);
	}
</style>
