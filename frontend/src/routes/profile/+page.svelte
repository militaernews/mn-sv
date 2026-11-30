<script lang="ts">
	import IconUser from '~icons/lucide/user-round';
	import IconBook from '~icons/lucide/book-open';
	import IconStar from '~icons/lucide/star';
	import IconImage from '~icons/lucide/image';
	import IconGift from '~icons/lucide/gift';
	import IconCopy from '~icons/lucide/copy';
	import IconShare from '~icons/lucide/share-2';
	import IconBell from '~icons/lucide/bell';
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import IconCheck from '~icons/lucide/check';
	import IconExternalLink from '~icons/lucide/external-link';
	import IconLogOut from '~icons/lucide/log-out';
	import SeoHead from '#lib/SeoHead.svelte';
	import SubscriptionPlans from '#lib/SubscriptionPlans.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { formatDate } from '#lib/date.js';
	import { formatDuration } from '#lib/limits.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	let copied = $state(false);
	let giftCode = $state('');
	let giftNotice = $state('');
	let watermark = $state('mn');
	let watermarkData = $state('');

	let notifyEnabled = $state(false);
	let notifyBusy = $state(false);
	let notifyNotice = $state('');
	const pushSupported = $derived(
		typeof window !== 'undefined' &&
			'serviceWorker' in navigator &&
			'PushManager' in window &&
			Boolean(data.vapidPublicKey)
	);

	onMount(() => {
		fetch('/api/push')
			.then((response) => (response.ok ? response.json() : null))
			.then((result: { enabled?: boolean } | null) => (notifyEnabled = Boolean(result?.enabled)))
			.catch(() => undefined);
	});

	function applicationServerKey(key: string): Uint8Array<ArrayBuffer> {
		const padding = '='.repeat((4 - (key.length % 4)) % 4);
		const base64 = (key + padding).replace(/-/g, '+').replace(/_/g, '/');
		const binary = atob(base64);
		const bytes = new Uint8Array(new ArrayBuffer(binary.length));
		for (let index = 0; index < binary.length; index++) {
			bytes[index] = binary.charCodeAt(index);
		}
		return bytes;
	}

	async function toggleNotifications() {
		if (!pushSupported || notifyBusy) return;
		notifyBusy = true;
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
				notifyNotice = s('profileNotificationsOff');
			} else {
				const permission = await Notification.requestPermission();
				if (permission !== 'granted') {
					notifyNotice = s('profileNotificationsDenied');
					return;
				}
				let subscription = await registration.pushManager.getSubscription();
				if (!subscription) {
					subscription = await registration.pushManager.subscribe({
						userVisibleOnly: true,
						applicationServerKey: applicationServerKey(data.vapidPublicKey)
					});
				}
				const response = await fetch(`/api/push?lang=${localeState.value}`, {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify(subscription.toJSON())
				});
				if (response.ok) {
					notifyEnabled = true;
					notifyNotice = s('profileNotificationsTest');
				}
			}
		} catch (err) {
			console.error('Push setup failed:', err);
			notifyNotice = s('profileNotificationsUnavailable');
		} finally {
			notifyBusy = false;
		}
	}

	$effect(() => {
		if (typeof localStorage === 'undefined') return;
		watermark = localStorage.getItem('mn-watermark') ?? 'mn';
		watermarkData = localStorage.getItem('mn-watermark-data') ?? '';
	});

	const canCustom = $derived(data.canBrand);
	const lang = $derived(localeState.value === 'de' ? 'de' : 'en');
	const daily = $derived(data.daily);
	const percentLeft = $derived(Math.round(daily.fraction * 100));
	const projectedLeft = $derived(Math.round(daily.projectedFraction * 100));
	const resetIn = $derived(formatDuration(daily.resetInMs));

	function saveWatermark() {
		localStorage.setItem('mn-watermark', watermark);
		if (watermarkData) localStorage.setItem('mn-watermark-data', watermarkData);
	}

	function pickWatermark(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			watermarkData = String(reader.result ?? '');
			watermark = 'custom';
			saveWatermark();
		};
		reader.readAsDataURL(file);
	}

	async function copyLink() {
		try {
			await navigator.clipboard.writeText(data.referral.url);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {}
	}

	async function redeemGift() {
		giftNotice = '';
		try {
			const response = await fetch('/api/gift', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ code: giftCode.trim() })
			});
			if (!response.ok) {
				giftNotice = s('giftFailed');
				return;
			}
			const result = await response.json();
			giftNotice = result.kind === 'reset' ? s('giftResetDone') : s('giftRedeemed');
			giftCode = '';
			await invalidateAll();
		} catch {
			giftNotice = s('giftFailed');
		}
	}

	async function shareLink() {
		if (typeof navigator.share !== 'function') return copyLink();
		try {
			await navigator.share({
				title: s('profileReferral'),
				text: s('profileReferralText'),
				url: data.referral.url
			});
		} catch {
			// The native share sheet was dismissed; nothing to do.
		}
	}
</script>

{#key localeState.value}
	<SeoHead title={s('profileTitle')} description={s('profileText')} path="/profile" />
	<main class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
		<h1
			class="flex items-center gap-3 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl"
		>
			<IconUser class="size-8 text-[var(--accent)]" />
			{s('profileTitle')}
		</h1>
		<p class="mt-2 text-[var(--muted)]">{s('profileText')}</p>

		{#if data.reward}
			<p
				class="mt-4 flex items-center gap-2 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-3 text-sm font-bold text-[var(--accent)]"
			>
				<IconCheck class="size-4" aria-hidden="true" />
				{s('rewardUnlocked')}
			</p>
		{/if}

		{#if data.user}
			<div
				class="mt-6 flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 shadow-sm"
			>
				<span
					class="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]"
				>
					<IconUser class="size-5" aria-hidden="true" />
				</span>
				<div class="min-w-0">
					<strong class="block truncate text-sm font-bold text-[var(--strong)]">
						{data.user.name}
					</strong>
					<span class="text-xs text-[var(--muted)]">
						{data.user.provider === 'telegram' ? 'Telegram' : 'Google'}
					</span>
				</div>
				<span
					class="ml-auto rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-extrabold tracking-wide text-[var(--accent)] uppercase"
				>
					{data.role}
				</span>
			</div>
		{:else}
			<p
				class="mt-8 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 text-sm text-[var(--muted)]"
			>
				{s('profileNoAccess')}
			</p>
		{/if}

		<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
			<div class="flex flex-wrap items-start justify-between gap-3">
				<div>
					<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
						<IconStar class="size-5 text-[var(--accent)]" />
						{s('profilePlan')}
					</h2>
					{#if data.exp}
						<p class="mt-1 text-sm text-[var(--muted)]">
							{s('profileActiveUntil')}: {formatDate(data.exp)}
						</p>
					{/if}
				</div>
				<a href="/settings" class="text-sm font-bold text-[var(--accent)] hover:underline">
					{s('navSettings')} →
				</a>
			</div>

			<div class="mt-5 rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-4">
				{#if data.usage.unlimited}
					<div class="flex items-center justify-between gap-3">
						<div>
							<div class="text-sm font-bold text-[var(--strong)]">{s('profileLimitsTitle')}</div>
							<div class="mt-1 flex items-baseline gap-1">
								<strong class="text-4xl font-extrabold text-[var(--strong)]">∞</strong>
								<span class="text-sm text-[var(--muted)]">{s('profileUnlimited')}</span>
							</div>
						</div>
						<a
							href="/docs"
							class="text-[var(--muted)] hover:text-[var(--accent)]"
							aria-label={s('profileLimitsTitle')}
						>
							<IconExternalLink class="size-4" aria-hidden="true" />
						</a>
					</div>
				{:else}
					<div class="flex items-baseline justify-between gap-3">
						<div class="text-sm font-bold text-[var(--strong)]">{s('profileUsesToday')}</div>
						<div class="text-sm font-semibold text-[var(--muted)]">
							{data.usage.used} / {data.usage.limit}
						</div>
					</div>
					<div
						class="usage-hatch relative mt-3 h-9 overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--card)]"
					>
						<div
							class="absolute inset-y-0 left-0 bg-[var(--accent-soft)] transition-[width] duration-500"
							style="width: {daily.fraction * 100}%"
						></div>
						<div
							class="absolute inset-y-0 w-0.5 bg-[var(--strong)]"
							style="left: {daily.projectedFraction * 100}%"
							title="{s('profileProjected')}: {projectedLeft}%"
						></div>
						<span
							class="absolute top-1/2 right-3 -translate-y-1/2 text-xs font-semibold text-[var(--strong)]"
						>
							↻ {resetIn}
						</span>
					</div>
					<p class="mt-2 text-xs text-[var(--muted)]">
						{percentLeft}% {s('profileLeft')} · {s('profileProjected')}: {projectedLeft}%
					</p>
				{/if}
			</div>

			{#if data.canManage}
				<a
					href="/admin"
					class="mt-4 inline-flex text-sm font-bold text-[var(--accent)] hover:underline"
				>
					{s('navAdmin')} →
				</a>
			{/if}
		</section>

		<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
			<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
				<IconBell class="size-5 text-[var(--accent)]" aria-hidden="true" />
				{s('profileNotificationsTitle')}
			</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">{s('profileNotificationsText')}</p>
			<ul class="mt-4 space-y-1 text-sm text-[var(--muted)]">
				<li>· {s('profileNotificationsUse1')}</li>
				<li>· {s('profileNotificationsUse2')}</li>
				<li>· {s('profileNotificationsUse3')}</li>
			</ul>
			<div class="mt-5 flex flex-wrap items-center gap-3">
				<button
					type="button"
					disabled={!pushSupported || notifyBusy}
					class="rounded-full px-5 py-2.5 text-sm font-bold transition disabled:opacity-50 {notifyEnabled
						? 'border border-[var(--line)] text-[var(--muted)] hover:border-[var(--accent)]'
						: 'bg-[var(--accent)] text-[var(--accent-ink)] hover:brightness-110'}"
					onclick={toggleNotifications}
				>
					{notifyEnabled ? s('profileNotificationsDisable') : s('profileNotificationsEnable')}
				</button>
				<span class="text-xs text-[var(--muted)]">
					{notifyEnabled ? s('profileNotificationsOn') : s('profileNotificationsOff')}
				</span>
			</div>
			{#if notifyNotice}
				<p class="mt-3 text-sm font-semibold text-[var(--accent)]" role="status">
					{notifyNotice}
				</p>
			{/if}
		</section>

		<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
			<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
				<IconGift class="size-5 text-[var(--accent)]" />
				{s('profileReferral')}
			</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">{s('profileReferralText')}</p>
			{#if data.referral.url}
				<div class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
					<code
						class="min-w-0 flex-1 overflow-x-auto rounded-lg border border-[var(--line)] bg-[var(--bg-2)] p-3 text-xs"
						>{data.referral.url}</code
					>
					<div class="flex shrink-0 gap-2">
						<button
							type="button"
							class="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--accent-ink)] transition hover:brightness-110"
							onclick={copyLink}
						>
							{#if copied}<IconCheck class="size-4" />{:else}<IconCopy class="size-4" />{/if}
							{copied ? s('profileCopied') : s('profileCopy')}
						</button>
						<button
							type="button"
							class="inline-flex items-center gap-2 rounded-full border border-[var(--line)] px-4 py-2 text-sm font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
							onclick={shareLink}
						>
							<IconShare class="size-4" aria-hidden="true" />
							{s('profileShare')}
						</button>
					</div>
				</div>
				<div class="mt-4 grid grid-cols-2 gap-3 sm:max-w-sm">
					<div class="rounded-xl bg-[var(--bg-2)] p-3 text-center">
						<strong class="block text-xl text-[var(--accent)]">{data.referral.stats.invited}</strong
						>
						<span class="text-xs text-[var(--muted)]">{s('profileInvited')}</span>
					</div>
					<div class="rounded-xl bg-[var(--bg-2)] p-3 text-center">
						<strong class="block text-xl text-[var(--accent)]"
							>{data.referral.stats.converted}</strong
						>
						<span class="text-xs text-[var(--muted)]">{s('profileConverted')}</span>
					</div>
				</div>
			{:else}
				<p class="mt-3 text-sm text-[var(--muted)]">{s('profileReferralLogin')}</p>
				<a
					href="/login?next=%2Fprofile"
					class="mt-4 inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-[var(--accent-ink)]"
				>
					{s('navLogin')} →
				</a>
			{/if}

			<div class="mt-6 border-t border-[var(--line)] pt-5">
				<h3 class="text-sm font-bold text-[var(--strong)]">{s('giftTitle')}</h3>
				<p class="mt-1 text-sm text-[var(--muted)]">{s('giftText')}</p>
				<div class="mt-3 flex flex-wrap gap-2">
					<input
						class="min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2 text-sm"
						placeholder={s('giftPlaceholder')}
						bind:value={giftCode}
						aria-label={s('giftTitle')}
					/>
					<button
						type="button"
						class="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--accent-ink)] transition hover:brightness-110"
						onclick={redeemGift}
					>
						{s('giftRedeem')}
					</button>
				</div>
				{#if giftNotice}
					<p class="mt-2 text-sm font-semibold text-[var(--accent)]">{giftNotice}</p>
				{/if}
			</div>
		</section>

		<SubscriptionPlans plan={data.plan} role={data.role} exp={data.exp} telegram={data.telegram} />

		<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
			<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
				<IconBook class="size-5 text-[var(--accent)]" />
				{s('profileDocs')}
			</h2>
			<ul class="mt-3 grid gap-2 sm:grid-cols-2">
				{#each data.docs as doc}
					<li>
						<a
							href={doc.href}
							class="block rounded-xl border border-[var(--line)] p-3 transition hover:border-[var(--accent)]"
						>
							<strong class="block text-sm">{doc.name[lang]}</strong>
							<span class="text-xs text-[var(--muted)]">{doc.summary[lang]}</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>

		{#if canCustom}
			<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
				<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
					<IconImage class="size-5 text-[var(--accent)]" />
					{s('profileWatermark')}
				</h2>
				<p class="mt-2 text-sm text-[var(--muted)]">{s('profileWatermarkText')}</p>
				<div class="mt-4 flex flex-wrap items-center gap-3">
					<select class="select-bordered select" bind:value={watermark} onchange={saveWatermark}>
						<option value="mn">{s('brandWatermarkDefault')}</option>
						<option value="none">{s('brandWatermarkNone')}</option>
						<option value="custom">{s('brandWatermarkCustom')}</option>
					</select>
					{#if watermark === 'custom'}
						<input
							class="file-input-bordered file-input"
							type="file"
							accept="image/png,image/jpeg,image/webp,image/svg+xml"
							onchange={pickWatermark}
						/>
					{/if}
					<a
						href="/brand"
						class="inline-flex items-center rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--accent-ink)] transition hover:brightness-110"
					>
						/brand
					</a>
				</div>
			</section>
		{/if}

		{#if data.user}
			<div class="mt-12 flex justify-center">
				<a
					href="/auth/logout"
					class="inline-flex items-center gap-2 rounded-full border border-[var(--line)] px-5 py-2.5 text-sm font-bold text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
				>
					<IconLogOut class="size-4" aria-hidden="true" />
					{s('navLogout')}
				</a>
			</div>
		{/if}

		<SiteFooter />
	</main>
{/key}
