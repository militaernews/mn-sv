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
	import AiProvidersCard from '#lib/AiProvidersCard.svelte';
	import RevealValue from '#lib/RevealValue.svelte';
	import { reveal } from '#lib/reveal.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { formatDate } from '#lib/date.js';
	import { formatDuration } from '#lib/limits.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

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
		<header class="p-hero" use:reveal={{ y: 18 }}>
			<span class="p-avatar" aria-hidden="true">{initial}</span>
			<div class="min-w-0 flex-1">
				<p class="p-eyebrow">{m.profileTitle()}</p>
				<h1 class="p-title truncate">{data.user.name}</h1>
				<p class="mt-1 flex flex-wrap items-center gap-2 text-sm text-[var(--muted)]">
					{m.profileSignedInWith({ provider })}
					<span class="p-badge">{planName}</span>
				</p>
			</div>
			<a href="/auth/logout" class="{secondary} w-full sm:w-auto" data-sveltekit-reload>
				<IconLogOut class="size-4" aria-hidden="true" />
				{m.navLogout()}
			</a>
		</header>

		{#if data.identity.telegram || data.identity.email}
			<dl class="p-identity">
				{#if data.identity.telegram}
					<dt>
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
					<dt>{m.profileEmail()}</dt>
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
			<p class="p-notice" role="status">
				<IconCheck class="size-4 shrink-0" aria-hidden="true" />
				{data.reward ? m.rewardUnlocked() : m.profilePaid()}
			</p>
		{/if}

		<div class="mt-6 grid gap-4 lg:grid-cols-2 lg:items-start">
			<!-- Plan and usage -->
			<section class="p-card" aria-labelledby="plan-title" use:reveal={{ y: 18, delay: 60 }}>
				<div class="flex flex-wrap items-start justify-between gap-3">
					<div class="min-w-0">
						<h2 id="plan-title" class="p-card-title">
							<IconSparkles class="size-5 text-[var(--accent)]" aria-hidden="true" />
							{m.profilePlan()}
						</h2>
						<p class="mt-1 text-2xl font-extrabold tracking-tight text-[var(--strong)]">
							{planName}
						</p>
						{#if data.exp && (data.plan === 'pro' || data.plan === 'max')}
							<p class="mt-0.5 text-sm text-[var(--muted)]">
								{m.profileActiveUntil()}: {formatDate(data.exp)}
							</p>
						{:else if data.plan === 'free'}
							<p class="mt-0.5 max-w-md text-sm text-[var(--muted)]">{m.profileFreeText()}</p>
						{:else if staff}
							<p class="mt-0.5 text-sm text-[var(--muted)]">{m.profileStaffText()}</p>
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
					<div class="p-usage">
						<div class="flex items-baseline justify-between gap-3 text-sm">
							<span id="usage-label" class="font-bold text-[var(--strong)]">
								{m.profileUsesToday()}
							</span>
							<span class="font-semibold text-[var(--muted)] tabular-nums">
								{daily.used} / {daily.limit}
							</span>
						</div>
						<div
							class="p-meter"
							role="meter"
							aria-labelledby="usage-label"
							aria-valuemin="0"
							aria-valuemax={daily.limit}
							aria-valuenow={daily.remaining}
							aria-valuetext="{percentLeft}% {m.profileLeft()}"
						>
							<div class="p-meter-fill" style="width: {daily.fraction * 100}%"></div>
							<div
								class="p-meter-mark"
								style="left: {daily.projectedFraction * 100}%"
								aria-hidden="true"
							></div>
						</div>
						<p
							class="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs text-[var(--muted)]"
						>
							<span
								>{percentLeft}% {m.profileLeft()} · {m.profileProjected()}: {projectedLeft}%</span
							>
							<span>{m.profileResetIn()} {formatDuration(daily.resetInMs, localeState.value)}</span>
						</p>
					</div>
				{:else if data.plan !== 'free'}
					<p class="mt-4 flex items-center gap-2 text-sm font-semibold text-[var(--muted)]">
						<span class="text-lg font-extrabold text-[var(--strong)]" aria-hidden="true">∞</span>
						{m.profileUnlimited()}
					</p>
				{/if}

				<details class="group mt-4 border-t border-[var(--line)] pt-3">
					<summary class="p-summary">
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
								class="p-input min-w-0 flex-1 basis-40"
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
			<section class="p-card" aria-labelledby="invite-title" use:reveal={{ y: 18, delay: 100 }}>
				<h2 id="invite-title" class="p-card-title">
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
						class="p-input min-w-0 flex-1 font-mono text-xs"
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

				<dl class="mt-4 grid grid-cols-2 gap-3">
					<div class="p-tile">
						<dt class="text-xs text-[var(--muted)]">{m.profileInvited()}</dt>
						<dd class="text-2xl font-extrabold text-[var(--strong)] tabular-nums">
							{referral.invited}
						</dd>
					</div>
					<div class="p-tile">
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
							<progress
								class="reward-progress mt-2"
								aria-labelledby="reward-label"
								max={referral.goal}
								value={rewardProgress}
							></progress>
						</div>
					{/if}
				{/if}
			</section>

			<!-- Notifications: only when the server can send them. -->
			{#if data.vapidPublicKey}
				<section class="p-card" aria-labelledby="notify-title" use:reveal={{ y: 18, delay: 140 }}>
					<div class="flex items-start justify-between gap-3">
						<div class="min-w-0">
							<h2 id="notify-title" class="p-card-title">
								<IconBell class="size-5 text-[var(--accent)]" aria-hidden="true" />
								{m.profileNotificationsTitle()}
							</h2>
							<p class="mt-1 text-sm text-[var(--muted)]">{m.profileNotificationsText()}</p>
						</div>
						{#if pushSupported !== false}
							<button
								type="button"
								class="p-switch shrink-0"
								role="switch"
								aria-checked={notifyEnabled}
								aria-label={m.profileNotificationsTitle()}
								disabled={!pushSupported || notifyBusy}
								onclick={toggleNotifications}
							>
								<span class="p-switch-track" class:is-on={notifyEnabled} aria-hidden="true">
									<span class="p-switch-dot"></span>
								</span>
							</button>
						{/if}
					</div>
					<ul class="mt-3 flex flex-wrap gap-2 text-xs text-[var(--muted)]">
						{#each [m.profileNotificationsUse1(), m.profileNotificationsUse2(), m.profileNotificationsUse3()] as use (use)}
							<li class="rounded-full border border-[var(--line)] px-3 py-1">{use}</li>
						{/each}
					</ul>
					{#if pushSupported === false}
						<p class="mt-3 text-sm text-[var(--muted)]">{m.profileNotificationsUnavailable()}</p>
					{:else}
						<p class="mt-3 text-xs text-[var(--muted)]">
							{notifyEnabled ? m.profileNotificationsOn() : m.profileNotificationsOff()}
						</p>
						<p class="mt-1 min-h-5 text-sm font-semibold text-[var(--accent)]" role="status">
							{notifyNotice}
						</p>
					{/if}
				</section>
			{/if}

			<!-- Role shortcuts -->
			{#if data.canBrand || data.canManage}
				<section class="p-card" aria-labelledby="tools-title" use:reveal={{ y: 18, delay: 180 }}>
					<h2 id="tools-title" class="p-card-title">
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

			<!-- AI provider keys (BYOK): the account's own models and their keys. -->
			<div class="lg:col-span-2">
				<AiProvidersCard />
			</div>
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
	/* Native progress bar: the browser keeps the semantics, these rules only
	   paint it (each engine's fill pseudo-element needs its own rule). */
	.reward-progress {
		appearance: none;
		border: 0 solid;
		overflow: clip;
		display: block;
		width: 100%;
		height: 0.5rem;
		border-radius: 999px;
		background: var(--bg-2);
	}
	.reward-progress::-webkit-progress-bar {
		background: transparent;
	}
	.reward-progress::-webkit-progress-value {
		background: var(--accent);
		border-radius: 999px;
		transition: inline-size 0.3s;
	}
	.reward-progress::-moz-progress-bar {
		background: var(--accent);
		border-radius: 999px;
		transition: inline-size 0.3s;
	}
	.p-hero {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1rem;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.25rem;
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
	}
	.p-avatar {
		display: grid;
		width: 3.5rem;
		height: 3.5rem;
		flex-shrink: 0;
		place-items: center;
		border-radius: 999px;
		background: linear-gradient(135deg, var(--accent), var(--strong));
		color: var(--accent-ink);
		font-size: 1.4rem;
		font-weight: 800;
		box-shadow: 0 0 0 4px var(--accent-soft);
	}
	.p-eyebrow {
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.p-title {
		font-size: 1.6rem;
		font-weight: 800;
		letter-spacing: -0.02em;
		color: var(--strong);
	}
	.p-badge {
		border-radius: 999px;
		background: var(--accent-soft);
		padding: 0.1rem 0.6rem;
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.p-identity {
		margin-top: 0.75rem;
		display: grid;
		gap: 0.35rem 1rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.85rem 1rem;
		font-size: 0.85rem;
	}
	.p-identity dt {
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
	@media (min-width: 40rem) {
		.p-identity {
			grid-template-columns: auto minmax(0, 1fr);
			align-items: center;
		}
	}
	.p-notice {
		margin-top: 1rem;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--accent);
		border-radius: 0.9rem;
		background: var(--accent-soft);
		padding: 0.7rem 1rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--accent);
	}
	.p-card {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1.15rem;
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
	}
	@media (min-width: 40rem) {
		.p-card {
			padding: 1.35rem;
		}
	}
	.p-card-title {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	.p-usage {
		margin-top: 1rem;
		border-radius: 0.8rem;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0.85rem;
	}
	.p-meter {
		position: relative;
		margin-top: 0.6rem;
		height: 0.6rem;
		overflow: hidden;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--card);
	}
	.p-meter-fill {
		position: absolute;
		inset: 0 auto 0 0;
		border-radius: 999px;
		background: var(--accent);
		transition: width 500ms ease;
	}
	.p-meter-mark {
		position: absolute;
		inset-block: 0;
		width: 2px;
		background: var(--strong);
	}
	.p-summary {
		display: flex;
		min-height: 2.5rem;
		cursor: pointer;
		list-style: none;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--accent);
	}
	.p-summary::-webkit-details-marker {
		display: none;
	}
	.p-input {
		min-height: 2.75rem;
		border-radius: 0.7rem;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0 0.75rem;
		font-size: 0.85rem;
		color: var(--ink);
	}
	.p-input:focus {
		border-color: var(--accent);
		outline: none;
	}
	.p-tile {
		border-radius: 0.8rem;
		background: var(--bg-2);
		padding: 0.75rem;
	}
	.p-switch {
		display: inline-flex;
		cursor: pointer;
	}
	.p-switch-track {
		position: relative;
		display: block;
		width: 2.6rem;
		height: 1.45rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--bg-2);
		transition: background-color 150ms ease;
	}
	.p-switch-dot {
		position: absolute;
		top: 0.16rem;
		left: 0.16rem;
		width: 1rem;
		height: 1rem;
		border-radius: 999px;
		background: var(--muted);
		transition:
			transform 150ms ease,
			background-color 150ms ease;
	}
	.p-switch-track.is-on {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.p-switch-track.is-on .p-switch-dot {
		transform: translateX(1.12rem);
		background: var(--accent);
	}
	.p-switch:focus-visible .p-switch-track {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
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
	@media (prefers-reduced-motion: reduce) {
		.p-meter-fill,
		.p-switch-track,
		.p-switch-dot {
			transition: none;
		}
	}
</style>
