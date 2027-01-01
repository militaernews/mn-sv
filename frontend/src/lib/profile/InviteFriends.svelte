<script lang="ts">
	/** The invite link, ways to pass it on, and how far it is to the free week. */
	import { onMount } from 'svelte';
	import IconCheck from '~icons/lucide/check';
	import IconCopy from '~icons/lucide/copy';
	import IconSend from '~icons/lucide/send';
	import IconShare from '~icons/lucide/share-2';
	import IconUser from '~icons/lucide/user-round';
	import IconUsers from '~icons/lucide/users-round';
	import { m } from '#lib/paraglide/messages.js';
	import { openExternal } from '#lib/telegram.js';
	import { PRIMARY, QUIET } from './buttons.js';
	import Pane from './Pane.svelte';

	interface Referral {
		url: string;
		invited: number;
		converted: number;
		goal: number;
		eligible: boolean;
	}
	let {
		referral,
		copied,
		oncopy
	}: {
		referral: Referral;
		/** The link was copied a moment ago. */ copied: boolean;
		oncopy: () => void;
	} = $props();

	const claimed = $derived(referral.converted >= referral.goal);
	// Not URLSearchParams: some Telegram apps show its "+" instead of a space.
	const telegram = $derived(
		`https://t.me/share/url?url=${encodeURIComponent(referral.url)}&text=${encodeURIComponent(m.profileInviteShare())}`
	);

	let canShare = $state(false);
	onMount(() => {
		canShare = typeof navigator.share === 'function';
	});
	const share = () =>
		// Closing the sheet of the device rejects; there is nothing to say about that.
		navigator.share({ text: m.profileInviteShare(), url: referral.url }).catch(() => undefined);
</script>

<Pane id="invite-title" title={m.profileReferral()} icon={IconUsers}>
	<p class="mt-1 text-muted">{m.profileReferralText()}</p>

	{#if referral.eligible}
		<div class="mt-4 text-sm text-muted">
			{#if claimed}
				<p class="flex items-center gap-2 font-bold text-strong">
					<IconCheck class="size-5 text-accent" aria-hidden="true" />{m.profileRewardClaimed()}
				</p>
			{:else}
				<div class="mb-2 grid grid-cols-10 gap-[0.3rem]" aria-hidden="true">
					{#each { length: referral.goal }, i}
						<span
							class={[
								'grid aspect-square max-w-10 place-items-center rounded-full border [&_svg]:size-[55%] [&_svg]:opacity-45 motion-safe:animate-[friends-in_260ms_cubic-bezier(0.22,1,0.36,1)_calc(var(--i)*30ms)_backwards]',
								i < referral.converted
									? 'border-transparent bg-accent text-accent-ink [&_svg]:opacity-100'
									: i < referral.invited
										? 'border-accent bg-accent-soft text-accent [&_svg]:opacity-100'
										: 'border-line bg-page-2 text-muted'
							]}
							style:--i={i}
						>
							<IconUser />
						</span>
					{/each}
				</div>
				<p>{m.profileRewardProgress({ count: referral.converted, goal: referral.goal })}</p>
			{/if}
		</div>
	{/if}

	<dl class="mt-4 grid grid-cols-2 gap-[0.6rem]">
		<div class="rounded-[0.9rem] bg-page-2 px-[0.85rem] py-[0.6rem]">
			<dt class="flex items-center gap-[0.45rem] text-[0.8125rem] text-muted">
				<i class="size-[0.7rem] rounded-full border border-accent bg-accent-soft"
				></i>{m.profileInvited()}
			</dt>
			<dd class="text-[1.375rem] font-extrabold leading-[1.3] tabular-nums text-strong">
				{referral.invited}
			</dd>
		</div>
		<div class="rounded-[0.9rem] bg-page-2 px-[0.85rem] py-[0.6rem]">
			<dt class="flex items-center gap-[0.45rem] text-[0.8125rem] text-muted">
				<i class="size-[0.7rem] rounded-full border border-accent bg-accent"
				></i>{m.profileConverted()}
			</dt>
			<dd class="text-[1.375rem] font-extrabold leading-[1.3] tabular-nums text-strong">
				{referral.converted}
			</dd>
		</div>
	</dl>

	{#if referral.url}
		<label for="invite-link" class="mt-4 block text-[0.8125rem] font-bold text-muted"
			>{m.profileInviteLink()}</label
		>
		<input
			id="invite-link"
			class="input mt-[0.35rem] h-auto min-h-11 w-full rounded-[0.8rem] border-line bg-page-2 px-[0.85rem] text-base text-ellipsis text-ink"
			value={referral.url}
			readonly
			onfocus={(event) => event.currentTarget.select()}
		/>
		<div class="mt-[0.6rem] flex flex-wrap gap-2 [&>*]:flex-auto">
			<button type="button" class={PRIMARY} onclick={oncopy}>
				{#if copied}
					<IconCheck class="size-4.5" aria-hidden="true" />
				{:else}
					<IconCopy class="size-4.5" aria-hidden="true" />
				{/if}
				{copied ? m.profileCopied() : m.profileCopy()}
			</button>
			<a
				class={QUIET}
				href={telegram}
				target="_blank"
				rel="noopener"
				onclick={(event) => {
					event.preventDefault();
					openExternal(telegram);
				}}
			>
				<IconSend class="size-4.5" aria-hidden="true" />
				<span class="sr-only">{m.profileShare()}: </span>Telegram
			</a>
			{#if canShare}
				<button type="button" class={QUIET} onclick={share}>
					<IconShare class="size-4.5" aria-hidden="true" />
					{m.profileShare()}
				</button>
			{/if}
		</div>
	{/if}
</Pane>

<style>
	@keyframes -global-friends-in {
		from {
			opacity: 0;
			transform: scale(0.6);
		}
	}
</style>
