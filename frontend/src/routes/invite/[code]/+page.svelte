<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { fade, fly, scale } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import IconUserCheck from '~icons/lucide/user-check';
	import IconKeyRound from '~icons/lucide/key-round';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { formatDate } from '#lib/date.js';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	const loginUrl = $derived(`https://t.me/${data.bot}?start=login`);
	const greeting = $derived(data.username ? `${s('inviteHello')}, ${data.username}!` : '');
	const ogTitle = $derived(greeting || s('inviteTitle'));
	const ogDescription = $derived(greeting ? `${greeting} ${s('inviteText')}` : s('inviteText'));

	const reduced =
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const t = (duration = 260) => ({ duration: reduced ? 0 : duration, easing: cubicOut });

	// Accepted: welcome first, then the profile.
	let welcome = $state(false);
	$effect(() => {
		if (!form?.welcome) return;
		welcome = true;
		const timer = setTimeout(() => void goto('/profile'), 2800);
		return () => clearTimeout(timer);
	});
</script>

{#key localeState.value}
	<SeoHead title={ogTitle} description={ogDescription} path="/invite/{data.code}" />
	<main class="mx-auto max-w-lg px-4 py-12">
		<div class="mt-8 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm sm:p-8">
			{#if welcome}
				<div
					class="welcome py-6 text-center"
					aria-live="polite"
					in:scale={{ ...t(340), start: 0.92 }}
				>
					<div class="welcome-radar" aria-hidden="true">
						<span class="ring r1" style:--d="0s"></span>
						<span class="ring r2" style:--d="0.35s"></span>
						<span class="sweep"></span>
						{#each [0, 1, 2, 3, 4, 5, 6, 7] as i (i)}
							<span class="spark" style:--i={i}></span>
						{/each}
						<span class="welcome-icon"><IconUserCheck class="size-7" /></span>
					</div>
					<h1
						class="mt-5 text-2xl font-extrabold text-[var(--strong)]"
						in:fly={{ ...t(320), y: 10, delay: reduced ? 0 : 180 }}
					>
						{s('inviteWelcome')}
					</h1>
					<p
						class="mt-2 text-sm text-[var(--muted)]"
						in:fly={{ ...t(320), y: 8, delay: reduced ? 0 : 300 }}
					>
						{s('inviteWelcomeText')}
					</p>
					<span class="welcome-progress" aria-hidden="true"></span>
				</div>
			{:else}
				<div in:fade={t(160)} out:fade={t(120)}>
					<span
						class="grid size-14 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"
					>
						<IconKeyRound class="size-6" aria-hidden="true" />
					</span>
					<h1 class="mt-4 text-2xl font-extrabold text-[var(--strong)]">
						{greeting || s('inviteTitle')}
					</h1>
					<p class="mt-2 text-sm text-[var(--muted)]">
						{#if greeting}<strong class="text-[var(--strong)]">{data.username}</strong> ·
						{/if}
						{s('inviteText')}
					</p>
					<p class="mt-4 text-sm text-[var(--muted)]">
						{s('inviteBound')}: <strong class="text-[var(--strong)]">{data.telegramId}</strong>
					</p>
					<p class="mt-1 text-xs text-[var(--muted)]">
						{s('inviteExpires')}: {formatDate(data.expiresAt)}
					</p>

					{#if form?.message}
						<p
							class="mt-4 rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-4 py-3 text-sm"
							role="alert"
						>
							{form.message}
						</p>
					{/if}

					{#if data.needsLogin}
						<a
							href={loginUrl}
							target="_blank"
							rel="noopener noreferrer"
							onclick={() =>
								(document.cookie = `mn-next=${encodeURIComponent(`/invite/${data.code}`)}; path=/; max-age=600; SameSite=Lax`)}
							class="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#24A1DE] px-5 py-3 text-sm font-semibold text-white"
						>
							{s('inviteLogin')}
						</a>
					{:else if data.wrongProvider || data.wrongUser}
						<p
							class="mt-6 rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-4 py-3 text-sm"
							role="alert"
						>
							{s('inviteWrongUser')}
						</p>
					{:else if !data.available}
						<p
							class="mt-6 rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-4 py-3 text-sm"
							role="alert"
						>
							{s('inviteUsed')}
						</p>
					{:else}
						<form method="POST" use:enhance class="mt-6">
							<button
								type="submit"
								class="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-bold text-[var(--card)]"
							>
								<IconUserCheck class="size-5" aria-hidden="true" />
								{s('inviteAccept')}
							</button>
						</form>
					{/if}
				</div>
			{/if}
		</div>
		<SiteFooter />
	</main>
{/key}

<style>
	.welcome-radar {
		position: relative;
		display: grid;
		place-items: center;
		width: 9rem;
		height: 9rem;
		margin: 0 auto;
		overflow: hidden;
		border-radius: 50%;
		border: 1px solid var(--line);
		background: radial-gradient(circle, var(--accent-soft) 0%, transparent 72%);
	}
	.welcome-radar .ring {
		position: absolute;
		border-radius: 50%;
		border: 1px solid color-mix(in oklab, var(--accent) 30%, transparent);
	}
	.welcome-radar .r1 {
		width: 42%;
		height: 42%;
	}
	.welcome-radar .r2 {
		width: 74%;
		height: 74%;
	}
	.welcome-radar .ring {
		animation: pulse 2.4s ease-out infinite;
		animation-delay: var(--d, 0s);
	}
	.welcome-radar .sweep {
		position: absolute;
		inset: -12%;
		border-radius: 50%;
		background: conic-gradient(
			from 0deg,
			transparent 0deg 300deg,
			color-mix(in oklab, var(--accent) 28%, transparent) 360deg
		);
		animation: sweep 4s linear infinite;
	}
	.welcome-icon {
		position: relative;
		z-index: 1;
		display: grid;
		place-items: center;
		color: var(--accent);
		animation: arrive 0.7s cubic-bezier(0.2, 0.8, 0.3, 1.2) both;
	}
	.spark {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 5px;
		height: 5px;
		margin: -2.5px;
		border-radius: 50%;
		background: var(--accent);
		opacity: 0;
		animation: burst 1s ease-out 0.35s both;
		transform: rotate(calc(var(--i) * 45deg)) translateY(-46px);
	}
	@keyframes sweep {
		to {
			transform: rotate(360deg);
		}
	}
	@keyframes arrive {
		0% {
			opacity: 0;
			transform: scale(0.3) rotate(-12deg);
		}
		60% {
			transform: scale(1.25) rotate(6deg);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}
	@keyframes burst {
		0% {
			opacity: 0;
			transform: rotate(calc(var(--i) * 45deg)) translateY(-8px) scale(0.4);
		}
		30% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: rotate(calc(var(--i) * 45deg)) translateY(-46px) scale(1);
		}
	}
	.welcome-progress {
		display: block;
		width: 7rem;
		height: 3px;
		margin: 1.25rem auto 0;
		border-radius: 999px;
		background: var(--accent);
		transform-origin: left center;
		animation: progress 2.8s linear forwards;
		opacity: 0.6;
	}
	@keyframes pulse {
		0% {
			transform: scale(0.92);
			opacity: 0.9;
		}
		70% {
			transform: scale(1.06);
			opacity: 0.35;
		}
		100% {
			transform: scale(0.92);
			opacity: 0.9;
		}
	}
	@keyframes progress {
		from {
			transform: scaleX(0);
		}
		to {
			transform: scaleX(1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.welcome-radar .sweep,
		.welcome-radar .ring,
		.welcome-icon,
		.spark,
		.welcome-progress {
			animation: none;
		}
	}
</style>
