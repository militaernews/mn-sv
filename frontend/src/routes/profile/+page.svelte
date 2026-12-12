<script lang="ts">
	import IconBell from '~icons/lucide/bell';
	import IconCheck from '~icons/lucide/check';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconCopy from '~icons/lucide/copy';
	import IconGift from '~icons/lucide/gift';
	import IconLogOut from '~icons/lucide/log-out';
	import IconPalette from '~icons/lucide/palette';
	import IconSettings from '~icons/lucide/settings';
	import IconShare from '~icons/lucide/share-2';
	import IconShield from '~icons/lucide/shield';
	import IconSparkles from '~icons/lucide/sparkles';
	import { refreshAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import RevealValue from '#lib/RevealValue.svelte';
	import { reveal } from '#lib/reveal.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { formatDate } from '#lib/date.js';
	import { formatDuration } from '#lib/limits.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const card =
		'rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm transition-all duration-200 hover:border-[color-mix(in_srgb,var(--accent)_25%,var(--line))] hover:shadow-md sm:p-6';
	const heading = 'flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]';
	const primary =
		'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-ink)] transition hover:brightness-110 disabled:opacity-50';
	const secondary =
		'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[var(--line)] px-5 text-sm font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50';

	const initial = $derived(Array.from(data.user.name.trim())[0]?.toUpperCase() ?? '?');
	const provider = $derived(data.user.provider === 'telegram' ? 'Telegram' : 'Google');
	const staff = $derived(data.plan === 'admin' || data.plan === 'editor');
	const planName = $derived(
		{
			admin: m.profileRoleAdmin(),
			editor: m.profileRoleEditor(),
			max: m.planMax(),
			pro: m.planPro()
		}[data.plan] ?? m.profileRoleFree()
	);
	const daily = $derived(data.daily);
	const percentLeft = $derived(daily ? Math.round(daily.fraction * 100) : 0);
	const projectedLeft = $derived(daily ? Math.round(daily.projectedFraction * 100) : 0);
	const referral = $derived(data.referral);
	const rewardProgress = $derived(Math.min(referral.converted, referral.goal));

	// Invite link
	let copied = $state(false);
	let canShare = $state(false);
	async function copyLink() {
		try {
			await navigator.clipboard.writeText(referral.url);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			// Clipboard access was refused; the link stays selectable in the field.
		}
	}
	async function shareLink() {
		try {
			await navigator.share({
				title: m.profileReferral(),
				text: m.profileReferralText(),
				url: referral.url
			});
		} catch {
			// The native share sheet was dismissed; nothing to do.
		}
	}

	// Gift codes
	let giftCode = $state('');
	let giftNotice = $state('');
	let giftBusy = $state(false);
	async function redeemGift(event: SubmitEvent) {
		event.preventDefault();
		if (!giftCode.trim() || giftBusy) return;
		giftBusy = true;
		giftNotice = '';
		try {
			const response = await fetch('/api/gift', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ code: giftCode.trim() })
			});
			if (!response.ok) {
				giftNotice = m.giftFailed();
				return;
			}
			const result = await response.json();
			giftNotice = result.kind === 'reset' ? m.giftResetDone() : m.giftRedeemed();
			giftCode = '';
			await refreshAll();
		} catch {
			giftNotice = m.giftFailed();
		} finally {
			giftBusy = false;
		}
	}

	// Push notifications
	let pushSupported = $state<boolean | null>(null);
	let notifyEnabled = $state(false);
	let notifyBusy = $state(false);
	let notifyNotice = $state('');

	onMount(() => {
		canShare = typeof navigator.share === 'function';
		pushSupported =
			Boolean(data.vapidPublicKey) && 'serviceWorker' in navigator && 'PushManager' in window;
		if (!pushSupported) return;
		fetch('/api/push')
			.then((response) => (response.ok ? response.json() : null))
			.then((result: { enabled?: boolean } | null) => (notifyEnabled = Boolean(result?.enabled)))
			.catch(() => undefined);
	});

	function applicationServerKey(key: string): Uint8Array<ArrayBuffer> {
		const padding = '='.repeat((4 - (key.length % 4)) % 4);
		const binary = atob((key + padding).replace(/-/g, '+').replace(/_/g, '/'));
		const bytes = new Uint8Array(new ArrayBuffer(binary.length));
		for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
		return bytes;
	}

	async function toggleNotifications() {
		if (!pushSupported || notifyBusy) return;
		notifyBusy = true;
		notifyNotice = '';
		try {
			const registration = await navigator.serviceWorker.ready;
			if (notifyEnabled) {
				const subscription = await registration.pushManager.getSubscription();
				if (subscription) {
					await fetch('/api/push', {
						method: 'DELETE',
						headers: { 'content-type': 'application/json' },
						body: JSON.stringify(subscription.toJSON())
					});
					await subscription.unsubscribe();
				}
				notifyEnabled = false;
				notifyNotice = m.profileNotificationsOff();
			} else {
				if ((await Notification.requestPermission()) !== 'granted') {
					notifyNotice = m.profileNotificationsDenied();
					return;
				}
				const subscription =
					(await registration.pushManager.getSubscription()) ??
					(await registration.pushManager.subscribe({
						userVisibleOnly: true,
						applicationServerKey: applicationServerKey(data.vapidPublicKey)
					}));
				const response = await fetch(`/api/push?lang=${localeState.value}`, {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify(subscription.toJSON())
				});
				if (response.ok) {
					notifyEnabled = true;
					notifyNotice = m.profileNotificationsTest();
				}
			}
		} catch (err) {
			console.error('Push setup failed:', err);
			notifyNotice = m.profileNotificationsUnavailable();
		} finally {
			notifyBusy = false;
		}
	}
</script>

{#key localeState.value}
	<SeoHead title={m.profileTitle()} description={m.profileText()} path="/profile" />
	<main class="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
		<!-- Identity -->
		<header class="flex flex-wrap items-center gap-4" use:reveal={{ y: 18 }}>
			<span
				class="grid size-14 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-2xl font-extrabold text-[var(--accent-ink)] shadow-sm"
				aria-hidden="true"
			>
				{initial}
			</span>
			<div class="min-w-0 flex-1">
				<p class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
					{m.profileTitle()}
				</p>
				<h1
					class="truncate text-2xl font-extrabold tracking-tight text-[var(--strong)] sm:text-3xl"
				>
					{data.user.name}
				</h1>
				<p class="mt-1 flex flex-wrap items-center gap-2 text-sm text-[var(--muted)]">
					{m.profileSignedInWith({ provider })}
					<span
						class="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-[var(--accent)] uppercase"
					>
						{planName}
					</span>
				</p>
			</div>
			<a href="/auth/logout" class="{secondary} w-full sm:w-auto" data-sveltekit-reload>
				<IconLogOut class="size-4" aria-hidden="true" />
				{m.navLogout()}
			</a>
		</header>

		{#if data.identity.telegram || data.identity.email}
			<dl
				class="mt-5 grid gap-1 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3 text-sm sm:grid-cols-[auto_1fr] sm:items-center sm:gap-x-4"
			>
				{#if data.identity.telegram}
					<dt class="px-1 text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
						{data.identity.telegram.startsWith('@')
							? m.profileTelegramUsername()
							: m.profileTelegramId()}
					</dt>
					<dd class="min-w-0">
						<RevealValue
							value={data.identity.telegram}
							label={data.identity.telegram.startsWith('@')
								? m.profileTelegramUsername()
								: m.profileTelegramId()}
							showLabel={m.profileReveal()}
							hideLabel={m.profileConceal()}
							hiddenLabel={m.profileHidden()}
						/>
					</dd>
				{/if}
				{#if data.identity.email}
					<dt class="px-1 text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
						{m.profileEmail()}
					</dt>
					<dd class="min-w-0">
						<RevealValue
							value={data.identity.email}
							label={m.profileEmail()}
							showLabel={m.profileReveal()}
							hideLabel={m.profileConceal()}
							hiddenLabel={m.profileHidden()}
						/>
					</dd>
				{/if}
			</dl>
		{/if}

		{#if data.reward || data.paid}
			<p
				class="mt-6 flex items-center gap-2 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-3 text-sm font-bold text-[var(--accent)]"
				role="status"
			>
				<IconCheck class="size-4 shrink-0" aria-hidden="true" />
				{data.reward ? m.rewardUnlocked() : m.profilePaid()}
			</p>
		{/if}

		<div class="mt-8 grid gap-4 lg:grid-cols-2 lg:items-start">
			<!-- Plan and usage -->
			<section class={card} aria-labelledby="plan-title" use:reveal={{ y: 18, delay: 60 }}>
				<div class="flex flex-wrap items-start justify-between gap-3">
					<div>
						<h2 id="plan-title" class={heading}>
							<IconSparkles class="size-5 text-[var(--accent)]" aria-hidden="true" />
							{m.profilePlan()}
						</h2>
						<p class="mt-2 text-3xl font-extrabold tracking-tight text-[var(--strong)]">
							{planName}
						</p>
						{#if data.exp && (data.plan === 'pro' || data.plan === 'max')}
							<p class="mt-1 text-sm text-[var(--muted)]">
								{m.profileActiveUntil()}: {formatDate(data.exp)}
							</p>
						{:else if data.plan === 'free'}
							<p class="mt-1 max-w-md text-sm text-[var(--muted)]">{m.profileFreeText()}</p>
						{:else if staff}
							<p class="mt-1 text-sm text-[var(--muted)]">{m.profileStaffText()}</p>
						{/if}
					</div>
					{#if !staff}
						<a href="/pricing" class={data.plan === 'free' ? primary : secondary}>
							{data.plan === 'free' ? m.profileSeePlans() : m.profileManagePlan()}
							<IconChevronRight class="size-4" aria-hidden="true" />
						</a>
					{/if}
				</div>

				{#if daily}
					<div class="mt-5 rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-4">
						<div class="flex items-baseline justify-between gap-3 text-sm">
							<span id="usage-label" class="font-bold text-[var(--strong)]">
								{m.profileUsesToday()}
							</span>
							<span class="font-semibold text-[var(--muted)] tabular-nums">
								{daily.used} / {daily.limit}
							</span>
						</div>
						<div
							class="usage-hatch relative mt-3 h-3 overflow-hidden rounded-full border border-[var(--line)] bg-[var(--card)]"
							role="meter"
							aria-labelledby="usage-label"
							aria-valuemin="0"
							aria-valuemax={daily.limit}
							aria-valuenow={daily.remaining}
							aria-valuetext="{percentLeft}% {m.profileLeft()}"
						>
							<div
								class="absolute inset-y-0 left-0 rounded-full bg-[var(--accent)] transition-[width] duration-500 motion-reduce:transition-none"
								style="width: {daily.fraction * 100}%"
							></div>
							<div
								class="absolute inset-y-0 w-0.5 bg-[var(--strong)]"
								style="left: {daily.projectedFraction * 100}%"
								aria-hidden="true"
							></div>
						</div>
						<p
							class="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs text-[var(--muted)]"
						>
							<span>
								{percentLeft}% {m.profileLeft()} · {m.profileProjected()}: {projectedLeft}%
							</span>
							<span>{m.profileResetIn()} {formatDuration(daily.resetInMs)}</span>
						</p>
					</div>
				{:else if data.plan !== 'free'}
					<p class="mt-4 text-sm font-semibold text-[var(--muted)]">
						<span class="text-lg font-extrabold text-[var(--strong)]" aria-hidden="true">∞</span>
						{m.profileUnlimited()}
					</p>
				{/if}

				<details class="group mt-5 border-t border-[var(--line)] pt-4">
					<summary
						class="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-bold text-[var(--accent)] [&::-webkit-details-marker]:hidden"
					>
						<IconGift class="size-4" aria-hidden="true" />
						{m.giftTitle()}
						<IconChevronRight
							class="size-4 transition-transform group-open:rotate-90 motion-reduce:transition-none"
							aria-hidden="true"
						/>
					</summary>
					<form class="mt-2" onsubmit={redeemGift}>
						<label for="gift-code" class="text-sm text-[var(--muted)]">{m.giftText()}</label>
						<div class="mt-2 flex flex-wrap gap-2">
							<input
								id="gift-code"
								class="min-h-11 min-w-0 flex-1 basis-40 rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 text-sm"
								placeholder={m.giftPlaceholder()}
								autocomplete="off"
								bind:value={giftCode}
							/>
							<button type="submit" class={primary} disabled={giftBusy || !giftCode.trim()}>
								{m.giftRedeem()}
							</button>
						</div>
						<p class="mt-2 min-h-5 text-sm font-semibold text-[var(--accent)]" role="status">
							{giftNotice}
						</p>
					</form>
				</details>
			</section>

			<!-- Invitations -->
			<section class={card} aria-labelledby="invite-title" use:reveal={{ y: 18, delay: 100 }}>
				<h2 id="invite-title" class={heading}>
					<IconGift class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{m.profileReferral()}
				</h2>
				<p class="mt-1 text-sm text-[var(--muted)]">{m.profileReferralText()}</p>

				<label for="invite-link" class="mt-4 block text-xs font-bold text-[var(--muted)]">
					{m.profileInviteLink()}
				</label>
				<div class="mt-1.5 flex flex-col gap-2 sm:flex-row">
					<input
						id="invite-link"
						class="min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 font-mono text-xs"
						value={referral.url}
						readonly
						onfocus={(event) => event.currentTarget.select()}
					/>
					<div class="flex gap-2">
						<button type="button" class="{primary} flex-1 sm:flex-none" onclick={copyLink}>
							{#if copied}
								<IconCheck class="size-4" aria-hidden="true" />
							{:else}
								<IconCopy class="size-4" aria-hidden="true" />
							{/if}
							{copied ? m.profileCopied() : m.profileCopy()}
						</button>
						{#if canShare}
							<button type="button" class="{secondary} flex-1 sm:flex-none" onclick={shareLink}>
								<IconShare class="size-4" aria-hidden="true" />
								{m.profileShare()}
							</button>
						{/if}
					</div>
				</div>
				<p class="sr-only" role="status">{copied ? m.profileCopied() : ''}</p>

				<dl class="mt-5 grid grid-cols-2 gap-3">
					<div class="rounded-xl bg-[var(--bg-2)] p-3">
						<dt class="text-xs text-[var(--muted)]">{m.profileInvited()}</dt>
						<dd class="text-2xl font-extrabold text-[var(--strong)] tabular-nums">
							{referral.invited}
						</dd>
					</div>
					<div class="rounded-xl bg-[var(--bg-2)] p-3">
						<dt class="text-xs text-[var(--muted)]">{m.profileConverted()}</dt>
						<dd class="text-2xl font-extrabold text-[var(--strong)] tabular-nums">
							{referral.converted}
						</dd>
					</div>
				</dl>

				{#if referral.eligible}
					{#if referral.converted >= referral.goal}
						<p class="mt-4 flex items-center gap-2 text-sm font-semibold text-[var(--muted)]">
							<IconCheck class="size-4 text-[var(--accent)]" aria-hidden="true" />
							{m.profileRewardClaimed()}
						</p>
					{:else}
						<div class="mt-4">
							<p id="reward-label" class="text-sm text-[var(--muted)]">
								{m.profileRewardProgress({ count: rewardProgress, goal: referral.goal })}
							</p>
							<div
								class="mt-2 h-2 overflow-hidden rounded-full bg-[var(--bg-2)]"
								role="progressbar"
								aria-labelledby="reward-label"
								aria-valuemin="0"
								aria-valuemax={referral.goal}
								aria-valuenow={rewardProgress}
							>
								<div
									class="h-full rounded-full bg-[var(--accent)]"
									style="width: {(rewardProgress / referral.goal) * 100}%"
								></div>
							</div>
						</div>
					{/if}
				{/if}
			</section>

			<!-- Notifications: only when the server can send them. -->
			{#if data.vapidPublicKey}
				<section class={card} aria-labelledby="notify-title" use:reveal={{ y: 18, delay: 140 }}>
					<h2 id="notify-title" class={heading}>
						<IconBell class="size-5 text-[var(--accent)]" aria-hidden="true" />
						{m.profileNotificationsTitle()}
					</h2>
					<p class="mt-1 text-sm text-[var(--muted)]">{m.profileNotificationsText()}</p>
					<ul class="mt-3 flex flex-wrap gap-2 text-xs text-[var(--muted)]">
						{#each [m.profileNotificationsUse1(), m.profileNotificationsUse2(), m.profileNotificationsUse3()] as use (use)}
							<li class="rounded-full border border-[var(--line)] px-3 py-1">{use}</li>
						{/each}
					</ul>
					{#if pushSupported === false}
						<p class="mt-4 text-sm text-[var(--muted)]">{m.profileNotificationsUnavailable()}</p>
					{:else}
						<div class="mt-4 flex flex-wrap items-center gap-3">
							<button
								type="button"
								class={notifyEnabled ? secondary : primary}
								aria-pressed={notifyEnabled}
								disabled={!pushSupported || notifyBusy}
								onclick={toggleNotifications}
							>
								{notifyEnabled ? m.profileNotificationsDisable() : m.profileNotificationsEnable()}
							</button>
							<span class="text-xs text-[var(--muted)]">
								{notifyEnabled ? m.profileNotificationsOn() : m.profileNotificationsOff()}
							</span>
						</div>
						<p class="mt-2 min-h-5 text-sm font-semibold text-[var(--accent)]" role="status">
							{notifyNotice}
						</p>
					{/if}
				</section>
			{/if}

			<!-- Role shortcuts -->
			{#if data.canBrand || data.canManage}
				<section class={card} aria-labelledby="tools-title" use:reveal={{ y: 18, delay: 180 }}>
					<h2 id="tools-title" class={heading}>
						<IconShield class="size-5 text-[var(--accent)]" aria-hidden="true" />
						{m.profileShortcuts()}
					</h2>
					<ul class="mt-4 grid gap-3 sm:grid-cols-2">
						{#if data.canBrand}
							<li>
								<a href="/brand" class="shortcut">
									<IconPalette class="size-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
									<span class="min-w-0 flex-1">
										<strong class="block text-sm text-[var(--strong)]">{m.brandTitle()}</strong>
										<span class="block text-xs text-[var(--muted)]">{m.profileBrandText()}</span>
									</span>
									<IconChevronRight class="size-4 shrink-0" aria-hidden="true" />
								</a>
							</li>
						{/if}
						{#if data.canManage}
							<li>
								<a href="/admin" class="shortcut">
									<IconShield class="size-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
									<span class="min-w-0 flex-1">
										<strong class="block text-sm text-[var(--strong)]">{m.navAdmin()}</strong>
										<span class="block text-xs text-[var(--muted)]">{m.profileAdminText()}</span>
									</span>
									<IconChevronRight class="size-4 shrink-0" aria-hidden="true" />
								</a>
							</li>
						{/if}
					</ul>
				</section>
			{/if}
		</div>

		<a
			href="/settings"
			class="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--accent)]"
		>
			<IconSettings class="size-4" aria-hidden="true" />
			{m.profileSettingsLink()}
			<IconChevronRight class="size-4" aria-hidden="true" />
		</a>

		<SiteFooter />
	</main>
{/key}

<style>
	.shortcut {
		display: flex;
		min-height: 44px;
		align-items: center;
		gap: 12px;
		border: 1px solid var(--line);
		border-radius: 12px;
		padding: 12px 16px;
		color: var(--muted);
		transition: border-color 150ms ease;
	}
	.shortcut:hover,
	.shortcut:focus-visible {
		border-color: var(--accent);
	}
</style>
