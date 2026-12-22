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
	<p class="mt-1 text-[var(--muted)]">{m.profileReferralText()}</p>

	{#if referral.eligible}
		<div class="goal">
			{#if claimed}
				<p class="claimed">
					<IconCheck class="size-5" aria-hidden="true" />{m.profileRewardClaimed()}
				</p>
			{:else}
				<div class="track" aria-hidden="true">
					{#each { length: referral.goal }, i}
						<span
							class={i < referral.converted
								? 'is-paid'
								: i < referral.invited
									? 'is-here'
									: undefined}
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

	<dl>
		<div>
			<dt><i class="is-here"></i>{m.profileInvited()}</dt>
			<dd>{referral.invited}</dd>
		</div>
		<div>
			<dt><i class="is-paid"></i>{m.profileConverted()}</dt>
			<dd>{referral.converted}</dd>
		</div>
	</dl>

	{#if referral.url}
		<label for="invite-link">{m.profileInviteLink()}</label>
		<input
			id="invite-link"
			value={referral.url}
			readonly
			onfocus={(event) => event.currentTarget.select()}
		/>
		<div class="ways">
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
	.goal {
		margin-top: 1rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.track {
		display: grid;
		grid-template-columns: repeat(10, minmax(0, 1fr));
		gap: 0.3rem;
		margin-bottom: 0.5rem;
	}
	.track span {
		display: grid;
		place-items: center;
		aspect-ratio: 1;
		max-width: 2.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--bg-2);
		color: var(--muted);
		animation: arrive 260ms cubic-bezier(0.22, 1, 0.36, 1) calc(var(--i) * 30ms) backwards;
	}
	.track :global(svg) {
		width: 55%;
		height: 55%;
		opacity: 0.45;
	}
	.track .is-here {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.track .is-paid {
		border-color: transparent;
		background: var(--accent);
		color: var(--accent-ink);
	}
	.track :is(.is-here, .is-paid) :global(svg) {
		opacity: 1;
	}
	.claimed {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-weight: 700;
		color: var(--strong);
	}
	.claimed :global(svg) {
		color: var(--accent);
	}

	dl {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.6rem;
		margin-top: 1rem;
	}
	dl div {
		border-radius: 0.9rem;
		background: var(--bg-2);
		padding: 0.6rem 0.85rem;
	}
	dt {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		font-size: 0.8125rem;
		color: var(--muted);
	}
	dt i {
		width: 0.7rem;
		height: 0.7rem;
		border: 1px solid var(--accent);
		border-radius: 999px;
		background: var(--accent-soft);
	}
	dt .is-paid {
		background: var(--accent);
	}
	dd {
		font-size: 1.375rem;
		font-weight: 800;
		line-height: 1.3;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}

	label {
		display: block;
		margin-top: 1rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--muted);
	}
	input {
		width: 100%;
		min-height: 2.75rem;
		margin-top: 0.35rem;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: var(--bg-2);
		padding-inline: 0.85rem;
		font-size: 1rem;
		text-overflow: ellipsis;
		color: var(--ink);
	}
	.ways {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.6rem;
	}
	.ways > * {
		flex: 1 1 auto;
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: scale(0.6);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.track span {
			animation: none;
		}
	}
</style>
