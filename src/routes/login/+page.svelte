<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconSend from '~icons/lucide/send';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	const errorKey = $derived(
		typeof window === 'undefined'
			? ''
			: (new URLSearchParams(window.location.search).get('error') ?? '')
	);
	const errorText = $derived(
		errorKey && errorKey !== 'google-config' && errorKey !== 'telegram-config'
			? s('loginError')
			: ''
	);
	const next = $derived(
		typeof window === 'undefined'
			? '/'
			: new URLSearchParams(window.location.search).get('next') || '/'
	);
	const botLink = $derived(`https://t.me/${data.bot.replace(/^@/, '')}?start=login`);
	const googleLink = $derived(`/auth/google?next=${encodeURIComponent(next)}`);
	const requestId = $derived(
		typeof window === 'undefined'
			? ''
			: new URLSearchParams(window.location.search).get('rid') || ''
	);

	let awaitingBot = $state(false);
	let timer: ReturnType<typeof setInterval> | undefined;
	let polls = 0;

	function startWaiting() {
		awaitingBot = true;
		polls = 0;
		clearInterval(timer);
		timer = setInterval(async () => {
			try {
				const response = await fetch('/api/me');
				const result = (await response.json()) as { user: unknown };
				if (result.user) {
					clearInterval(timer);
					await goto(next);
					return;
				}
			} catch {
				// Keep waiting; a dropped poll is not a failed login.
			}
			if (++polls >= 40) {
				clearInterval(timer);
				awaitingBot = false;
			}
		}, 3000);
	}

	onMount(() => {
		document.cookie = `mn-next=${encodeURIComponent(next)}; path=/; max-age=600; SameSite=Lax`;
		return () => clearInterval(timer);
	});
</script>

{#key localeState.value}
	<SeoHead title={s('loginTitle')} description={s('loginLead')} path="/login" />
	<main class="relative mx-auto max-w-md px-4 py-12 sm:py-16">
		<a
			href="/"
			class="inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--accent)]"
		>
			<IconArrowLeft class="size-4" aria-hidden="true" /> MilitärNews
		</a>
		<div class="mt-8 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm sm:p-8">
			<div class="flex flex-col items-center text-center">
				<span
					class="grid size-14 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"
				>
					<IconSend class="size-6" aria-hidden="true" />
				</span>
				<h1 class="mt-4 text-2xl font-extrabold text-[var(--strong)]">{s('loginTitle')}</h1>
				<p class="mt-2 text-sm text-[var(--muted)]">{s('loginLead')}</p>
			</div>

			{#if errorText}
				<p
					class="mt-5 rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-4 py-3 text-sm text-[var(--muted)]"
					role="alert"
				>
					{errorText}{#if requestId}<span class="block text-xs opacity-60">ref {requestId}</span
						>{/if}
				</p>
			{/if}

			<div class="mt-8 space-y-3">
				{#if data.bot}
					<a
						href={botLink}
						target="_blank"
						rel="noopener noreferrer"
						onclick={startWaiting}
						class="inline-flex w-full items-center justify-center gap-3 rounded-full border-0 bg-[#24A1DE] px-5 py-3 text-sm font-semibold text-white shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2094cc] hover:shadow-xl"
					>
						<svg class="size-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
							<path
								d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.295.295-.605.295-.042 0-.084 0-.126-.01l.21-3.051 5.56-5.023c.242-.213-.054-.328-.373-.115L6.765 13.08l-2.994-.924c-.651-.204-.666-.651.136-.968l11.708-4.514c.54-.203 1.01.122.84.953z"
							/>
						</svg>
						<span>{awaitingBot ? s('loginWaiting') : s('loginTelegram')}</span>
					</a>
					{#if awaitingBot}
						<p class="text-center text-xs text-[var(--muted)]">{s('loginWaiting')}</p>
					{/if}
				{:else}
					<p class="text-sm text-[var(--muted)]">{s('loginTelegramConfigured')}</p>
				{/if}

				<a
					href="https://t.me/{data.bot.replace(/^@/, '')}?start=webapp"
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[var(--line)] bg-[var(--card)] px-5 py-3 text-sm font-semibold text-[var(--strong)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
				>
					{s('loginWebapp')}
				</a>

				{#if data.google}
					<a
						href={googleLink}
						class="inline-flex w-full items-center justify-center gap-3 rounded-full border border-[var(--line)] bg-[var(--card)] px-5 py-3 text-sm font-semibold text-[var(--strong)] shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--accent)] hover:text-[var(--accent)] hover:shadow-md"
					>
						<svg class="size-5" viewBox="0 0 24 24" aria-hidden="true">
							<path
								fill="#4285F4"
								d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
							/>
							<path
								fill="#34A853"
								d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
							/>
							<path
								fill="#FBBC05"
								d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84z"
							/>
							<path
								fill="#EA4335"
								d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.05l3.66 2.84c.87-2.6 3.3-4.51 6.16-4.51z"
							/>
						</svg>
						<span>{s('loginGoogle')}</span>
					</a>
				{:else}
					<p class="text-sm text-[var(--muted)]">{s('loginGoogleConfigured')}</p>
				{/if}
			</div>
		</div>
	</main>
{/key}
