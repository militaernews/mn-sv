<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import IconArrow from '~icons/lucide/arrow-right';
	import IconCheck from '~icons/lucide/check';
	import IconChevron from '~icons/lucide/chevron-right';
	import IconLock from '~icons/lucide/lock';
	import IconLogOut from '~icons/lucide/log-out';
	import IconPalette from '~icons/lucide/palette';
	import IconSettings from '~icons/lucide/settings';
	import IconShield from '~icons/lucide/shield';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import AiKeys from '#lib/profile/AiKeys.svelte';
	import { QUIET } from '#lib/profile/buttons.js';
	import GiftForm from '#lib/profile/GiftForm.svelte';
	import InviteFriends from '#lib/profile/InviteFriends.svelte';
	import NextStep from '#lib/profile/NextStep.svelte';
	import Notifications from '#lib/profile/Notifications.svelte';
	import Pane from '#lib/profile/Pane.svelte';
	import PlanPane from '#lib/profile/PlanPane.svelte';
	import { nextSteps } from '#lib/profile/steps.js';
	import { revealing } from '#lib/reveal.js';
	import RevealValue from '#lib/RevealValue.svelte';
	import { rightsFor } from '#lib/rights.js';
	import AccountNav from '#lib/AccountNav.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import PageShell from '#lib/PageShell.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { copyText } from '#lib/toast.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const provider = $derived(data.user.provider === 'telegram' ? 'Telegram' : 'Google');
	const planName = $derived(
		{
			admin: m.profileRoleAdmin,
			editor: m.profileRoleEditor,
			max: m.planMax,
			pro: m.planPro
		}[data.plan] ?? m.profileRoleFree
	);
	/** What the account signed in with, blurred until tapped. */
	const known = $derived.by(() => {
		const { telegram, email } = data.identity;
		const name = telegram?.startsWith('@') ? m.profileTelegramUsername() : m.profileTelegramId();
		return [
			...(telegram ? [{ value: telegram, label: name }] : []),
			...(email ? [{ value: email, label: m.profileEmail() }] : [])
		];
	});
	const news = $derived(
		data.reward
			? m.rewardUnlocked()
			: // The address keeps `?paid=1`, so only while there is a pass.
				data.paid && data.plan !== 'free' && m.profilePaid()
	);

	let keys = $state<AiKeys>();
	/** Linked AI keys; `null` until the list has arrived. */
	let keyCount = $state<number | null>(null);
	const urgent = $derived(
		nextSteps({
			plan: data.plan,
			provider: data.user.provider,
			exp: data.exp,
			daily: data.daily
		})
	);

	let copied = $state(false);
	let settle: ReturnType<typeof setTimeout>;
	async function copyInvite() {
		copied = await copyText(data.referral.url, m.docsLinkCopied(), m.toastCopyFailed());
		clearTimeout(settle);
		settle = setTimeout(() => (copied = false), 2000);
	}
</script>

{#key localeState.value}
	<SeoHead title={m.profileTitle()} description={m.profileText()} path="/profile" />
	<PageShell class="grid content-start gap-4">
		<PageHeader title={data.user.name} eyebrow={m.profileTitle()}>
			{#snippet actions()}
				<span class="leave-wrap">
					<a href="/auth/logout" class={QUIET} data-sveltekit-reload>
						<IconLogOut class="size-4.5" aria-hidden="true" />
						<!-- Only the icon on narrow screens, the word stays for screen readers. -->
						<span class="max-sm:sr-only">{m.navLogout()}</span>
					</a>
				</span>
			{/snippet}
			<div class="who" {@attach revealing({ y: 14 })}>
				<p class="role">
					{m.profileSignedInWith({ provider })}
					<span class="flag">{planName()}</span>
				</p>
				{#if known.length}
					<dl>
						{#each known as { value, label } (label)}
							<div>
								<dt>{label}</dt>
								<dd>
									<RevealValue
										{value}
										{label}
										showLabel={m.profileReveal()}
										hideLabel={m.profileConceal()}
										hiddenLabel={m.profileHidden()}
									/>
								</dd>
							</div>
						{/each}
					</dl>
				{/if}
			</div>
		</PageHeader>
		<AccountNav />

		{#if news}
			<div class="news" role="status">
				<IconCheck class="size-6" aria-hidden="true" />
				<p>{news}</p>
				<a href="/tools">{m.toolsTitle()}<IconArrow class="size-4.5" aria-hidden="true" /></a>
			</div>
		{/if}

		{#if data.limitReached && data.daily}
			<div class="news limit" role="alert">
				<IconLock class="size-6" aria-hidden="true" />
				<p>{m.profileLimitReached({ limit: data.daily.limit })}</p>
				<a href="/pricing">{m.profileSeePlans()}<IconArrow class="size-4.5" aria-hidden="true" /></a
				>
			</div>
		{/if}

		<div {@attach revealing({ y: 14, delay: 50 })}>
			<PlanPane
				plan={data.plan}
				name={planName()}
				exp={data.exp}
				daily={data.daily}
				onfree={() => void refreshAll()}
			/>
		</div>

		<NextStep
			{urgent}
			opens={rightsFor(data.plan).has('apps')}
			wantsKey={keyCount === 0}
			limit={data.daily?.limit ?? 0}
			exp={data.exp}
			onkey={() => keys?.add()}
		/>

		<div class="columns">
			{#if data.referral.url}
				<div class="column">
					<InviteFriends referral={data.referral} {copied} oncopy={copyInvite} />
				</div>
			{/if}
			<div class="column">
				<GiftForm />
				<!-- Only when the server can send them. -->
				{#if data.vapidPublicKey}
					<Notifications publicKey={data.vapidPublicKey} daily={data.plan === 'pro'} />
				{/if}
				{#if data.canBrand || data.canManage}
					<Pane id="shortcuts-title" title={m.profileShortcuts()} icon={IconShield}>
						<ul class="ways">
							{#if data.canBrand}
								<li>
									<a href="/brand">
										<IconPalette class="size-5" aria-hidden="true" />
										<span><strong>{m.brandTitle()}</strong>{m.profileBrandText()}</span>
										<IconChevron class="size-4" aria-hidden="true" />
									</a>
								</li>
							{/if}
							{#if data.canManage}
								<li>
									<a href="/admin">
										<IconShield class="size-5" aria-hidden="true" />
										<span><strong>{m.navAdmin()}</strong>{m.profileAdminText()}</span>
										<IconChevron class="size-4" aria-hidden="true" />
									</a>
								</li>
							{/if}
						</ul>
					</Pane>
				{/if}
			</div>
		</div>

		<AiKeys bind:this={keys} bind:count={keyCount} />

		<a href="/settings" class="settings">
			<IconSettings class="size-4.5" aria-hidden="true" />
			{m.profileSettingsLink()}
			<IconChevron class="size-4" aria-hidden="true" />
		</a>
	</PageShell>
{/key}

<style>
	.who {
		display: grid;
		gap: 0.5rem;
		margin-top: 0.65rem;
	}
	.role {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.6rem;
		font-size: 0.9375rem;
		color: var(--muted);
	}
	.flag {
		border-radius: 999px;
		background: var(--accent-soft);
		padding: 0.1rem 0.65rem;
		font-size: 0.8125rem;
		font-weight: 800;
		color: var(--accent);
	}
	dl {
		display: flex;
		flex: 1 1 100%;
		flex-wrap: wrap;
		gap: 0 2rem;
		border-top: 1px solid var(--line);
		padding-top: 0.6rem;
		margin-top: 0.15rem;
		margin-bottom: -0.5rem;
	}
	dl div {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		column-gap: 0.4rem;
		min-width: 0;
	}
	dt {
		font-size: 0.875rem;
		color: var(--muted);
	}
	dd {
		min-width: 0;
	}
	.leave-wrap {
		display: flex;
	}
	@media (width < 40rem) {
		.leave-wrap :global(a) {
			align-self: start;
			width: 2.75rem;
			padding: 0;
		}
	}

	.news {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.8rem;
		border: 1px solid var(--accent);
		border-radius: 1.25rem;
		background: var(--accent-soft);
		padding: 0.6rem 1.25rem;
	}
	.news > :global(svg) {
		flex: none;
		color: var(--accent);
	}
	.news p {
		flex: 1 1 14rem;
		font-weight: 700;
		color: var(--strong);
	}
	.news a {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 2.75rem;
		font-weight: 700;
		color: var(--accent);
	}
	.news a:hover {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.news.limit {
		border-color: color-mix(in oklab, var(--color-error) 60%, var(--line));
		background: color-mix(in oklab, var(--color-error) 9%, var(--card));
	}
	.news.limit > :global(svg) {
		color: color-mix(in oklab, var(--color-error) 75%, var(--ink));
	}

	.columns {
		display: grid;
		gap: 1rem;
	}
	.column {
		display: grid;
		align-content: start;
		gap: 1rem;
		min-width: 0;
	}
	@media (width >= 56rem) {
		.columns:has(> :nth-child(2)) {
			grid-template-columns: 1fr 1fr;
		}
	}
	.ways {
		display: grid;
		gap: 0.5rem;
		margin-top: 0.75rem;
	}
	.ways a {
		display: flex;
		align-items: center;
		gap: 0.85rem;
		min-height: 3.75rem;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		padding: 0.6rem 1rem;
		font-size: 0.875rem;
		color: var(--muted);
		transition: border-color 150ms ease;
	}
	.ways a:hover {
		border-color: var(--accent);
	}
	.ways span {
		flex: 1;
	}
	.ways strong {
		display: block;
		font-size: 0.9375rem;
		color: var(--strong);
	}
	.ways a > :global(svg) {
		flex: none;
		color: var(--accent);
	}
	.settings {
		display: inline-flex;
		align-items: center;
		justify-self: start;
		gap: 0.5rem;
		min-height: 2.75rem;
		font-size: 0.9375rem;
		font-weight: 700;
		color: var(--muted);
	}
	.settings:hover {
		color: var(--accent);
	}
</style>
