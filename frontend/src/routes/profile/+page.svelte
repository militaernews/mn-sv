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

	const newsLink =
		'inline-flex min-h-11 items-center gap-[0.4rem] font-bold text-accent hover:underline hover:underline-offset-[0.2em]';
	const wayLink =
		'flex min-h-15 items-center gap-[0.85rem] rounded-[0.9rem] border border-line px-4 py-[0.6rem] text-sm text-muted transition-colors duration-150 hover:border-accent';
</script>

{#key localeState.value}
	<SeoHead title={m.profileTitle()} description={m.profileText()} path="/profile" />
	<PageShell class="grid content-start gap-4">
		<PageHeader title={data.user.name} eyebrow={m.profileTitle()}>
			{#snippet actions()}
				<span class="flex">
					<a
						href="/auth/logout"
						class={[QUIET, 'max-[40rem]:w-11 max-[40rem]:self-start max-[40rem]:p-0']}
						data-sveltekit-reload
					>
						<IconLogOut class="size-4.5" aria-hidden="true" />
						<!-- Only the icon on narrow screens, the word stays for screen readers. -->
						<span class="max-sm:sr-only">{m.navLogout()}</span>
					</a>
				</span>
			{/snippet}
			<div class="mt-[0.65rem] grid gap-2" {@attach revealing({ y: 14 })}>
				<p class="flex flex-wrap items-center gap-x-[0.6rem] gap-y-1 text-[0.9375rem] text-muted">
					{m.profileSignedInWith({ provider })}
					<span
						class="rounded-full bg-accent-soft px-[0.65rem] py-[0.1rem] text-[0.8125rem] font-extrabold text-accent"
						>{planName()}</span
					>
				</p>
				{#if known.length}
					<dl
						class="mt-[0.15rem] mb-[-0.5rem] flex flex-[1_1_100%] flex-wrap gap-x-8 border-t border-line pt-[0.6rem]"
					>
						{#each known as { value, label } (label)}
							<div class="flex min-w-0 flex-wrap items-center gap-x-[0.4rem]">
								<dt class="text-sm text-muted">{label}</dt>
								<dd class="min-w-0">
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
			<div
				class="flex flex-wrap items-center gap-x-[0.8rem] gap-y-1 rounded-[1.25rem] border border-accent bg-accent-soft px-5 py-[0.6rem] [&>p]:flex-[1_1_14rem] [&>p]:font-bold [&>p]:text-strong [&>svg]:shrink-0 [&>svg]:text-accent"
				role="status"
			>
				<IconCheck class="size-6" aria-hidden="true" />
				<p>{news}</p>
				<a href="/tools" class={newsLink}
					>{m.toolsTitle()}<IconArrow class="size-4.5" aria-hidden="true" /></a
				>
			</div>
		{/if}

		{#if data.limitReached && data.daily}
			<div
				class="flex flex-wrap items-center gap-x-[0.8rem] gap-y-1 rounded-[1.25rem] border border-[color:color-mix(in_oklab,var(--color-error)_60%,var(--line))] bg-[color-mix(in_oklab,var(--color-error)_9%,var(--card))] px-5 py-[0.6rem] [&>p]:flex-[1_1_14rem] [&>p]:font-bold [&>p]:text-strong [&>svg]:shrink-0 [&>svg]:text-[color:color-mix(in_oklab,var(--color-error)_75%,var(--ink))]"
				role="alert"
			>
				<IconLock class="size-6" aria-hidden="true" />
				<p>{m.profileLimitReached({ limit: data.daily.limit })}</p>
				<a href="/pricing" class={newsLink}
					>{m.profileSeePlans()}<IconArrow class="size-4.5" aria-hidden="true" /></a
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

		<div class={['grid gap-4', data.referral.url && 'min-[56rem]:grid-cols-2']}>
			{#if data.referral.url}
				<div class="grid min-w-0 content-start gap-4">
					<InviteFriends referral={data.referral} {copied} oncopy={copyInvite} />
				</div>
			{/if}
			<div class="grid min-w-0 content-start gap-4">
				<GiftForm />
				<!-- Only when the server can send them. -->
				{#if data.vapidPublicKey}
					<Notifications publicKey={data.vapidPublicKey} daily={data.plan === 'pro'} />
				{/if}
				{#if data.canBrand || data.canManage}
					<Pane id="shortcuts-title" title={m.profileShortcuts()} icon={IconShield}>
						<ul class="mt-3 grid gap-2">
							{#if data.canBrand}
								<li>
									<a href="/brand" class={wayLink}>
										<IconPalette class="size-5 flex-none text-accent" aria-hidden="true" />
										<span class="flex-1"
											><strong class="block text-[0.9375rem] text-strong">{m.brandTitle()}</strong
											>{m.profileBrandText()}</span
										>
										<IconChevron class="size-4 flex-none text-accent" aria-hidden="true" />
									</a>
								</li>
							{/if}
							{#if data.canManage}
								<li>
									<a href="/admin" class={wayLink}>
										<IconShield class="size-5 flex-none text-accent" aria-hidden="true" />
										<span class="flex-1"
											><strong class="block text-[0.9375rem] text-strong">{m.navAdmin()}</strong
											>{m.profileAdminText()}</span
										>
										<IconChevron class="size-4 flex-none text-accent" aria-hidden="true" />
									</a>
								</li>
							{/if}
						</ul>
					</Pane>
				{/if}
			</div>
		</div>

		<AiKeys bind:this={keys} bind:count={keyCount} />

		<a
			href="/settings"
			class="inline-flex min-h-11 items-center justify-self-start gap-2 text-[0.9375rem] font-bold text-muted hover:text-accent"
		>
			<IconSettings class="size-4.5" aria-hidden="true" />
			{m.profileSettingsLink()}
			<IconChevron class="size-4" aria-hidden="true" />
		</a>
	</PageShell>
{/key}
