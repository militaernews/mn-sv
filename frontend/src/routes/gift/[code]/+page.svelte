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
	let state = $state<'loading' | 'signin' | 'done' | 'error'>('loading');
	const loginHref = $derived(`/login?next=${encodeURIComponent(page.url.pathname)}`);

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
			state = response.ok ? 'done' : response.status === 401 ? 'signin' : 'error';
		} catch {
			state = 'error';
		}
		if (!alive) return;
		if (state === 'done') {
			void viewer.refresh();
			redirect = setTimeout(() => void goto('/profile'), 1200);
		}
		// Signed out: log in first, then come straight back here to redeem.
		if (state === 'signin')
			redirect = setTimeout(() => void goto(loginHref, { replace: true }), 1500);
	});
</script>

{#key localeState.value}
	<SeoHead title={s('giftTitle')} description={s('giftText')} path="/gift/{page.params.code}" />
	<main class="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
		<div
			class="mx-auto max-w-md rounded-2xl border border-[var(--line)] bg-[var(--card)] p-8 text-center shadow-sm"
		>
			<span
				class="mx-auto grid size-14 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"
			>
				{#if state === 'done'}<IconCheck class="size-6" />{:else}<IconGift class="size-6" />{/if}
			</span>
			<h1 class="mt-4 text-xl font-extrabold text-[var(--strong)]">{s('giftTitle')}</h1>
			<p class="mt-2 text-sm text-[var(--muted)]" aria-live="polite">
				{#if state === 'loading'}{s('giftLoading')}{:else if state === 'signin'}{s(
						'giftSignIn'
					)}{:else if state === 'done'}{s('giftDone')}{:else}{s('giftError')}{/if}
			</p>
			{#if state === 'signin'}
				<a href={loginHref} class="btn btn-primary mt-6 rounded-full">
					<IconLogIn class="size-4" aria-hidden="true" />
					{s('navLogin')}
				</a>
			{:else if state === 'error'}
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
