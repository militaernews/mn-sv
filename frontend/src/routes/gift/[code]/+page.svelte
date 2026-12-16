<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { onDestroy, onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import IconGift from '~icons/lucide/gift';
	import IconCheck from '~icons/lucide/check';
	import IconLogIn from '~icons/lucide/log-in';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { viewer } from '#lib/viewer.svelte.js';
	import { telegramInitData } from '#lib/telegram.js';
	import { page } from '$app/state';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	let status = $state<'loading' | 'signin' | 'done' | 'error'>('loading');
	/** What the code granted: the plan and its new end date, or a usage reset. */
	let granted = $state<{ kind: string; days: number; exp?: number } | null>(null);
	const loginHref = $derived(`/login?next=${encodeURIComponent(page.url.pathname)}`);
	const until = $derived(
		granted?.exp
			? new Intl.DateTimeFormat(localeState.value, { dateStyle: 'medium' }).format(
					new Date(granted.exp)
				)
			: ''
	);

	// Leaving the page cancels the pending redirect.
	let redirect: ReturnType<typeof setTimeout> | undefined;
	let alive = true;
	onDestroy(() => {
		alive = false;
		clearTimeout(redirect);
	});

	onMount(async () => {
		try {
			const response = await fetch('/api/gift', {
				method: 'POST',
				headers: {
					'content-type': 'application/json',
					...(telegramInitData() ? { 'x-telegram-init-data': telegramInitData() } : {})
				},
				body: JSON.stringify({ code: page.params.code })
			});
			if (response.ok) {
				granted = (await response.json().catch(() => null)) as typeof granted;
				status = 'done';
			} else {
				status = response.status === 401 ? 'signin' : 'error';
			}
		} catch {
			status = 'error';
		}
		if (!alive) return;
		if (status === 'done') {
			void viewer.refresh();
			// Time to see the gift unbox before the profile opens.
			redirect = setTimeout(() => void goto('/profile'), 2600);
		}
		// Signed out: log in first, then come straight back here to redeem.
		if (status === 'signin')
			redirect = setTimeout(() => void goto(loginHref, { replace: true }), 1500);
	});
</script>

{#key localeState.value}
	<SeoHead title={s('giftTitle')} description={s('giftText')} path="/gift/{page.params.code}" />
	<main class="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
		<div
			class="mx-auto max-w-md rounded-2xl border border-[var(--line)] bg-[var(--card)] p-8 text-center shadow-sm"
		>
			<!-- The brand radar, with the gift at its centre unboxing on success. -->
			<div class="gift-radar" class:unboxed={status === 'done'} aria-hidden="true">
				<span class="ring r2"></span>
				<span class="ring r1"></span>
				<span class="sweep"></span>
				{#each [0, 1, 2, 3, 4, 5, 6, 7] as i (i)}
					<span class="spark" style:--i={i}></span>
				{/each}
				<span class="gift-icon"><IconGift class="size-7" /></span>
				{#if status === 'done'}<span class="gift-check"><IconCheck class="size-4" /></span>{/if}
			</div>
			<h1 class="mt-5 text-xl font-extrabold text-[var(--strong)]">{s('giftTitle')}</h1>
			<p class="mt-2 text-sm text-[var(--muted)]" aria-live="polite">
				{#if status === 'loading'}{s('giftLoading')}{:else if status === 'signin'}{s(
						'giftSignIn'
					)}{:else if status === 'done'}{s('giftDone')}{:else}{s('giftError')}{/if}
			</p>
			{#if status === 'done' && granted}
				<p class="mt-3 text-base font-extrabold text-[var(--accent)]">
					{#if granted.kind === 'reset'}
						{s('giftResetDone')}
					{:else}
						{granted.kind.toUpperCase()}
						{#if until}· {m.giftActiveUntil({ date: until })}{/if}
					{/if}
				</p>
			{/if}
			{#if status === 'signin'}
				<a href={loginHref} class="btn btn-primary mt-6 rounded-full">
					<IconLogIn class="size-4" aria-hidden="true" />
					{s('navLogin')}
				</a>
			{:else if status === 'error'}
				<a
					href="/profile"
					class="mt-6 inline-block text-sm font-bold text-[var(--accent)] hover:underline"
				>
					{s('navProfile')} →
				</a>
			{/if}
		</div>
		<SiteFooter />
	</main>
{/key}

<style>
	.gift-radar {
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
	.gift-radar .ring {
		position: absolute;
		border-radius: 50%;
		border: 1px solid color-mix(in oklab, var(--accent) 30%, transparent);
	}
	.gift-radar .r1 {
		width: 42%;
		height: 42%;
	}
	.gift-radar .r2 {
		width: 74%;
		height: 74%;
	}
	.gift-radar .sweep {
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
	.gift-icon {
		position: relative;
		z-index: 1;
		display: grid;
		place-items: center;
		color: var(--accent);
	}
	.gift-check {
		position: absolute;
		z-index: 2;
		right: calc(50% - 1.45rem);
		bottom: calc(50% - 1.45rem);
		display: grid;
		place-items: center;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		background: var(--accent);
		color: #fff;
		animation: pop 0.35s ease-out 0.45s both;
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
	}
	.unboxed .gift-icon {
		animation: unbox 0.7s cubic-bezier(0.2, 0.8, 0.3, 1.2) both;
	}
	.unboxed .spark {
		animation: burst 0.9s ease-out 0.3s both;
		transform: rotate(calc(var(--i) * 45deg)) translateY(-46px);
	}
	@keyframes sweep {
		to {
			transform: rotate(360deg);
		}
	}
	@keyframes unbox {
		0% {
			transform: scale(1);
		}
		35% {
			transform: scale(0.72) rotate(-10deg);
		}
		65% {
			transform: scale(1.3) rotate(8deg);
		}
		100% {
			transform: scale(1.05);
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
	@keyframes pop {
		from {
			opacity: 0;
			transform: scale(0.4);
		}
		to {
			opacity: 1;
			transform: scale(1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.gift-radar .sweep,
		.unboxed .gift-icon,
		.unboxed .spark,
		.gift-check {
			animation: none;
		}
	}
</style>
