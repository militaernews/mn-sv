<script lang="ts">
	import IconUser from '~icons/lucide/user-round';
	import IconBook from '~icons/lucide/book-open';
	import IconStar from '~icons/lucide/star';
	import IconImage from '~icons/lucide/image';
	import IconGift from '~icons/lucide/gift';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import IconExternalLink from '~icons/lucide/external-link';
	import IconLogOut from '~icons/lucide/log-out';
	import IconCrown from '~icons/lucide/crown';
	import IconSparkles from '~icons/lucide/sparkles';
	import IconLoader from '~icons/lucide/loader-circle';
	import { invalidateAll } from '$app/navigation';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { formatDate } from '#lib/date.js';
	import { formatDuration } from '#lib/limits.js';
	import { PLANS, type PaidPlan } from '#lib/plans.js';
	import { getInitData, openInvoice } from '#lib/telegram.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	let copied = $state(false);
	let watermark = $state('mn');
	let watermarkData = $state('');
	let busy = $state(false);
	let notice = $state('');
	let activating = $state<PaidPlan | null>(null);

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

	async function activate(plan: PaidPlan) {
		activating = plan;
		notice = '';
		try {
			const response = await fetch('/api/stars', {
				method: 'POST',
				headers: {
					'content-type': 'application/json',
					'x-telegram-init-data': getInitData()
				},
				body: JSON.stringify({ action: 'activate', plan })
			});
			if (!response.ok) {
				notice = s('profileActivateFailed');
				return;
			}
			notice = s('planThanks');
			await invalidateAll();
		} catch {
			notice = s('profileActivateFailed');
		} finally {
			activating = null;
		}
	}

	async function subscribe(plan: PaidPlan) {
		busy = true;
		notice = '';
		try {
			const response = await fetch('/api/stars', {
				method: 'POST',
				headers: {
					'content-type': 'application/json',
					'x-telegram-init-data': getInitData()
				},
				body: JSON.stringify({ action: 'invoice', plan })
			});
			if (!response.ok) throw new Error(s('invoiceFailed'));
			const { url } = await response.json();
			openInvoice(url, (status) => {
				if (status === 'paid') void activate(plan);
			});
		} catch (cause) {
			notice = cause instanceof Error ? cause.message : s('invoiceFailed');
		} finally {
			busy = false;
		}
	}
</script>

{#key localeState.value}
	<SeoHead title={s('profileTitle')} description={s('profileText')} path="/profile" />
	<main class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
		<a href="/" class="text-sm font-semibold text-[var(--muted)] hover:text-[var(--accent)]">
			← {s('navHome')}
		</a>
		<h1
			class="mt-5 flex items-center gap-3 text-3xl font-extrabold text-[var(--strong)] sm:text-4xl"
		>
			<IconUser class="size-8 text-[var(--accent)]" />
			{s('profileTitle')}
		</h1>
		<p class="mt-2 text-[var(--muted)]">{s('profileText')}</p>

		{#if !data.user}
			<p
				class="mt-8 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 text-sm text-[var(--muted)]"
			>
				{s('profileNoAccess')}
			</p>
		{/if}

		<section class="mt-8 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
			<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
				<IconStar class="size-5 text-[var(--accent)]" />
				{s('profilePlan')}
			</h2>
			<p class="mt-3 text-2xl font-extrabold text-[var(--accent)] uppercase">{data.role}</p>
			{#if data.exp}
				<p class="mt-1 text-sm text-[var(--muted)]">
					{s('profileActiveUntil')}: {formatDate(data.exp)}
				</p>
			{/if}
			<p class="mt-1 text-sm text-[var(--muted)]">
				{s('profileUsesToday')}: {data.usage.unlimited
					? '∞'
					: `${data.usage.used} / ${data.usage.limit}`}
			</p>
			<a
				href="/settings"
				class="mt-4 inline-block text-sm font-bold text-[var(--accent)] hover:underline"
			>
				{s('navSettings')} →
			</a>
			{#if data.canManage}
				<a
					href="/admin"
					class="mt-4 ml-5 inline-block text-sm font-bold text-[var(--accent)] hover:underline"
				>
					Admin & Telemetrie →
				</a>
			{/if}
			{#if data.user}
				<a
					href="/auth/logout"
					class="mt-5 inline-flex items-center gap-2 rounded-full border border-[var(--line)] px-4 py-2 text-sm font-bold text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
				>
					<IconLogOut class="size-4" aria-hidden="true" />
					{s('navLogout')}
				</a>
			{/if}
		</section>

		<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm">
			<h2 class="mb-4 text-sm font-bold text-[var(--strong)]">{s('profileLimitsTitle')}</h2>
			<div class="flex flex-col gap-5 sm:flex-row sm:items-center">
				<div class="shrink-0 sm:w-40">
					<div class="text-sm font-bold text-[var(--strong)]">{s('profileDaily')}</div>
					<div class="flex items-baseline gap-1">
						<strong class="text-4xl font-extrabold text-[var(--strong)]">
							{data.usage.unlimited ? '∞' : `${percentLeft}%`}
						</strong>
						<span class="text-sm text-[var(--muted)]">
							{data.usage.unlimited ? s('profileUnlimited') : s('profileLeft')}
						</span>
						<a
							href="/docs"
							class="text-[var(--muted)] hover:text-[var(--accent)]"
							aria-label={s('profileLimitsTitle')}
						>
							<IconExternalLink class="size-3.5" aria-hidden="true" />
						</a>
					</div>
				</div>
				<div
					class="usage-hatch relative h-9 flex-1 overflow-hidden rounded-lg border border-[var(--line)]"
				>
					{#if !data.usage.unlimited}
						<div
							class="absolute inset-y-0 left-0 bg-[var(--accent-soft)] transition-[width] duration-500"
							style="width: {daily.fraction * 100}%"
						></div>
						<div
							class="absolute inset-y-0 w-0.5 bg-[var(--strong)]"
							style="left: {daily.projectedFraction * 100}%"
							title="{s('profileProjected')}: {projectedLeft}%"
						></div>
					{:else}
						<div class="absolute inset-0 bg-[var(--accent-soft)] opacity-40"></div>
					{/if}
					<span
						class="absolute top-1/2 right-3 -translate-y-1/2 text-xs font-semibold text-[var(--strong)]"
					>
						↻ {resetIn}
					</span>
				</div>
			</div>
			{#if !data.usage.unlimited}
				<p class="mt-3 text-xs text-[var(--muted)]">
					{s('profileProjected')}: {projectedLeft}%
				</p>
			{/if}
		</section>

		<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
			<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
				<IconSparkles class="size-5 text-[var(--accent)]" />
				{s('plansTitle')}
			</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">{s('plansText')}</p>
			{#if data.plan !== 'free'}
				<p
					class="mt-3 inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] px-4 py-2 text-sm font-bold"
				>
					<IconCheck class="size-4" />
					{s('currentPlan')}: {data.role}
					{#if data.exp}· {s('activeUntil')} {formatDate(data.exp)}{/if}
				</p>
			{/if}
			{#if notice}<p class="mt-3 text-sm font-semibold text-[var(--accent)]">{notice}</p>{/if}
			<div class="mt-4 grid gap-4 sm:grid-cols-2">
				{#each Object.entries(PLANS) as [id, plan] (id)}
					{@const selected = id as PaidPlan}
					<div class="flex flex-col rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-4">
						<div class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
							{#if id === 'max'}
								<IconCrown class="size-5 text-[var(--accent)]" aria-hidden="true" />
							{:else}
								<IconStar class="size-5 text-[var(--accent)]" aria-hidden="true" />
							{/if}
							{s(id === 'pro' ? 'planPro' : 'planMax')}
						</div>
						<ul class="mt-3 flex-1 space-y-1 text-sm text-[var(--muted)]">
							{#each plan.features as feature}
								<li class="flex items-center gap-2"><IconCheck class="size-4" /> {s(feature)}</li>
							{/each}
						</ul>
						<a
							href="https://t.me/MilitaerBot?start=buy_{selected}"
							target="_blank"
							rel="noopener noreferrer"
							aria-disabled={busy}
							class="btn mt-4 w-full btn-primary btn-sm"
							onclick={(event) => {
								if (getInitData()) {
									event.preventDefault();
									void subscribe(selected);
								}
							}}
						>
							<IconStar class="size-4" aria-hidden="true" />
							{s('subscribe')} · {plan.stars} ⭐ / {s('perMonth')}
						</a>
					</div>
				{/each}
			</div>
			{#if data.telegram && data.plan === 'free'}
				<p class="mt-4 text-xs text-[var(--muted)]">{s('profileActivateHint')}</p>
				<div class="mt-2 flex flex-wrap gap-2">
					{#each Object.keys(PLANS) as id (id)}
						<button
							type="button"
							disabled={activating !== null}
							class="inline-flex items-center gap-2 rounded-full border border-[var(--line)] px-4 py-2 text-sm font-bold transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
							onclick={() => void activate(id as PaidPlan)}
						>
							{#if activating === id}
								<IconLoader class="size-4 animate-spin" aria-hidden="true" />
							{:else}
								<IconCheck class="size-4" aria-hidden="true" />
							{/if}
							{s('profileActivate')} · {s(id === 'pro' ? 'planPro' : 'planMax')}
						</button>
					{/each}
				</div>
			{/if}
		</section>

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
					<a href="/brand" class="btn btn-primary btn-sm">/brand</a>
				</div>
			</section>
		{/if}

		<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
			<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
				<IconGift class="size-5 text-[var(--accent)]" />
				{s('profileReferral')}
			</h2>
			<p class="mt-2 text-sm text-[var(--muted)]">{s('profileReferralText')}</p>
			{#if data.referral.url}
				<div class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
					<code
						class="min-w-0 flex-1 overflow-x-auto rounded-lg border border-[var(--line)] bg-[var(--bg-2)] p-3 text-xs"
						>{data.referral.url}</code
					>
					<button class="btn shrink-0 btn-primary btn-sm" onclick={copyLink}>
						{#if copied}<IconCheck class="size-4" />{:else}<IconCopy class="size-4" />{/if}
						{copied ? s('profileCopied') : s('profileCopy')}
					</button>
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
		</section>
	</main>
{/key}
