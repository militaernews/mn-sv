<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import IconCheck from '~icons/lucide/check';
	import IconLoader from '~icons/lucide/loader-circle';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { viewer } from '#lib/viewer.svelte.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// The page is prerendered, so query parameters are read in the browser only.
	let params = $state(new URLSearchParams());
	const errorKey = $derived(params.get('error') ?? '');
	const showError = $derived(
		Boolean(errorKey) && errorKey !== 'google-config' && errorKey !== 'telegram-config'
	);
	const requestId = $derived(params.get('rid') ?? '');
	const next = $derived(safeNext(params.get('next')));
	const botLink = $derived(`https://t.me/${data.bot.replace(/^@/, '')}?start=login`);
	const googleLink = $derived(`/auth/google?next=${encodeURIComponent(next)}`);

	/** Only same-site paths; anything else returns home. */
	function safeNext(value: string | null) {
		return value && value.startsWith('/') && !value.startsWith('//') ? value : '/';
	}

	const benefits = $derived([m.loginBenefitSync(), m.loginBenefitPlan(), m.loginBenefitPassword()]);

	let awaitingBot = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	/** Bumped on every start and stop, so a poll still in flight knows it is stale. */
	let generation = 0;

	function stopWaiting() {
		generation++;
		clearTimeout(timer);
		awaitingBot = false;
	}

	/** Poll for the session the bot creates; back off gently and give up after ~2 minutes. */
	function startWaiting(polls = 0) {
		stopWaiting();
		awaitingBot = true;
		const run = generation;
		const poll = async () => {
			try {
				await viewer.refresh();
				if (run !== generation) return;
				if (viewer.signedIn) {
					stopWaiting();
					await goto(next, { refreshAll: true });
					return;
				}
			} catch {
				// Keep waiting; a dropped poll is not a failed login.
			}
			if (run !== generation) return;
			if (++polls >= 40) return stopWaiting();
			timer = setTimeout(poll, polls < 10 ? 2000 : 4000);
		};
		timer = setTimeout(poll, polls ? 0 : 2000);
		pollCount = () => polls;
	}
	let pollCount = () => 0;

	onMount(() => {
		params = new URLSearchParams(window.location.search);
		document.cookie = `mn-next=${encodeURIComponent(next)}; path=/; max-age=600; SameSite=Lax`;
		// Coming back from the Telegram app: check right away instead of waiting for the next poll.
		const onVisible = () => {
			// Keeps the poll count, so returning to the tab does not extend the time limit.
			if (awaitingBot && document.visibilityState === 'visible') startWaiting(pollCount() || 1);
		};
		document.addEventListener('visibilitychange', onVisible);
		return () => {
			document.removeEventListener('visibilitychange', onVisible);
			stopWaiting();
		};
	});
</script>

{#key localeState.value}
	<SeoHead title={m.loginTitle()} description={m.loginLead()} path="/login" />
	<main class="mx-auto flex w-full max-w-md flex-col px-4 py-10 sm:py-16">
		<div class="login-card">
			<div class="flex flex-col items-center text-center">
				<img
					src="/img/channels/MilitaerNews.webp"
					alt=""
					width="64"
					height="64"
					class="size-16 rounded-full object-cover shadow-lg"
				/>
				<h1 class="mt-4 text-2xl font-extrabold text-[var(--strong)]">{m.loginTitle()}</h1>
				<p class="mt-1.5 text-sm text-[var(--muted)]">{m.loginLead()}</p>
			</div>

			{#if showError}
				<p class="login-error" role="alert">
					{m.loginError()}
					{#if requestId}<span class="mt-1 block text-xs opacity-70">ref {requestId}</span>{/if}
				</p>
			{/if}

			<div class="mt-7 flex flex-col gap-3">
				{#if data.bot}
					{#if awaitingBot}
						<div class="login-waiting" role="status" aria-live="polite">
							<IconLoader class="size-5 shrink-0 animate-spin text-[#24A1DE]" aria-hidden="true" />
							<div class="min-w-0 flex-1 text-left">
								<p class="text-sm font-semibold text-[var(--strong)]">{m.loginWaiting()}</p>
								<p class="mt-0.5 text-xs text-[var(--muted)]">{m.loginWaitingHint()}</p>
							</div>
							<button type="button" class="login-cancel" onclick={stopWaiting}>
								{m.loginCancel()}
							</button>
						</div>
					{:else}
						<a
							href={botLink}
							target="_blank"
							rel="noopener noreferrer"
							onclick={() => startWaiting()}
							class="login-button login-telegram"
						>
							<svg class="size-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
								<path
									d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.295.295-.605.295-.042 0-.084 0-.126-.01l.21-3.051 5.56-5.023c.242-.213-.054-.328-.373-.115L6.765 13.08l-2.994-.924c-.651-.204-.666-.651.136-.968l11.708-4.514c.54-.203 1.01.122.84.953z"
								/>
							</svg>
							{m.loginTelegram()}
						</a>
					{/if}
				{:else}
					<p class="text-center text-sm text-[var(--muted)]">{m.loginTelegramConfigured()}</p>
				{/if}

				{#if data.google}
					<div class="login-divider" aria-hidden="true"><span>{m.loginOr()}</span></div>
					<a href={googleLink} class="login-button login-google" data-sveltekit-reload>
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
						{m.loginGoogle()}
					</a>
				{:else}
					<p class="text-center text-sm text-[var(--muted)]">{m.loginGoogleConfigured()}</p>
				{/if}
			</div>

			<ul class="mt-7 flex flex-col gap-2 border-t border-[var(--line)] pt-5">
				{#each benefits as benefit (benefit)}
					<li class="flex items-start gap-2.5 text-sm text-[var(--ink)]">
						<IconCheck class="mt-0.5 size-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
						{benefit}
					</li>
				{/each}
			</ul>
		</div>

		<p class="login-legal">
			{m.loginLegalPrefix()}
			<a href="/legal/terms">{m.legalTerms()}</a>
			{m.loginLegalAnd()}
			<a href="/legal/privacy">{m.loginLegalPrivacy()}</a>{m.loginLegalSuffix()}
			{m.loginLegalPurchases()}
			<a href="/legal/withdrawal">{m.loginLegalWithdrawal()}</a>.
		</p>
	</main>
{/key}

<style>
	.login-card {
		border-radius: 1.5rem;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 1.75rem 1.5rem;
		box-shadow: 0 10px 30px -18px rgb(0 0 0 / 0.35);
	}
	.login-error {
		margin-top: 1.25rem;
		border-radius: 0.875rem;
		border: 1px solid color-mix(in srgb, #e5484d 45%, var(--line));
		background: color-mix(in srgb, #e5484d 10%, var(--card));
		padding: 0.75rem 1rem;
		font-size: 0.875rem;
		color: var(--strong);
	}
	.login-button {
		display: inline-flex;
		width: 100%;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		border-radius: 999px;
		padding: 0.8rem 1.25rem;
		font-size: 0.9375rem;
		font-weight: 700;
		transition:
			transform 150ms ease,
			box-shadow 150ms ease,
			border-color 150ms ease,
			background-color 150ms ease;
	}
	.login-button:hover {
		transform: translateY(-1px);
	}
	.login-button:focus-visible,
	.login-cancel:focus-visible,
	.login-legal a:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.login-telegram {
		background: #24a1de;
		color: #fff;
		box-shadow: 0 8px 20px -10px #24a1de;
	}
	.login-telegram:hover {
		background: #2094cc;
	}
	.login-google {
		border: 1px solid var(--line);
		background: var(--card);
		color: var(--strong);
	}
	.login-google:hover {
		border-color: var(--accent);
	}
	.login-waiting {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		border-radius: 1rem;
		border: 1px solid color-mix(in srgb, #24a1de 45%, var(--line));
		background: color-mix(in srgb, #24a1de 8%, var(--card));
		padding: 0.75rem 0.875rem;
	}
	.login-cancel {
		flex-shrink: 0;
		border-radius: 999px;
		padding: 0.375rem 0.75rem;
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--muted);
	}
	.login-cancel:hover {
		color: var(--strong);
		background: var(--bg-2);
	}
	.login-divider {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		font-size: 0.75rem;
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}
	.login-divider::before,
	.login-divider::after {
		content: '';
		height: 1px;
		flex: 1;
		background: var(--line);
	}
	.login-legal {
		margin-top: 1.25rem;
		padding: 0 0.5rem;
		text-align: center;
		font-size: 0.75rem;
		line-height: 1.6;
		color: var(--muted);
	}
	.login-legal a {
		color: var(--ink);
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	.login-legal a:hover {
		color: var(--accent);
	}
	@media (prefers-reduced-motion: reduce) {
		.login-button {
			transition: none;
		}
		.login-button:hover {
			transform: none;
		}
	}
</style>
