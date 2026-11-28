<script lang="ts">
	import { onMount } from 'svelte';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconSend from '~icons/lucide/send';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';

	let { data }: { data: { bot: string; google: boolean } } = $props();
	const errorKey = $derived(
		typeof window === 'undefined'
			? ''
			: (new URLSearchParams(window.location.search).get('error') ?? '')
	);
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	const errorText = $derived(
		errorKey && errorKey !== 'google-config' && errorKey !== 'telegram-config'
			? s('loginError')
			: ''
	);

	onMount(() => {
		const next = new URLSearchParams(location.search).get('next');
		if (next)
			document.cookie = `mn-next=${encodeURIComponent(next)}; path=/; max-age=600; SameSite=Lax`;
		if (!data.bot) return;
		const widget = document.createElement('script');
		widget.async = true;
		widget.src = 'https://telegram.org/js/telegram-widget.js?22';
		widget.setAttribute('data-telegram-login', data.bot);
		widget.setAttribute('data-size', 'large');
		widget.setAttribute('data-auth-url', `${location.origin}/auth/telegram/callback`);
		widget.setAttribute('data-request-access', 'write');
		document.getElementById('telegram-login')?.appendChild(widget);
	});
</script>

{#key localeState.value}
	<SeoHead title={s('loginTitle')} description={s('loginLead')} path="/login" />
	<main class="relative mx-auto max-w-md px-4 pt-16 pb-20">
		<a href="/" class="inline-flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">
			<IconArrowLeft class="size-4" aria-hidden="true" /> MilitärNews
		</a>
		<div class="mt-8 rounded-3xl border border-[var(--line)] bg-[var(--card)] p-8 shadow-sm">
			<h1 class="text-3xl font-extrabold text-[var(--strong)]">{s('loginTitle')}</h1>
			<p class="mt-3 text-sm leading-relaxed text-[var(--muted)]">{s('loginLead')}</p>

			{#if errorText}
				<p
					class="mt-5 rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-4 py-3 text-sm text-[var(--muted)]"
				>
					{errorText}
				</p>
			{/if}

			<div class="mt-8 grid gap-4">
				{#if data.bot}
					<div id="telegram-login" class="flex justify-center"></div>
				{:else}
					<p class="text-sm text-[var(--muted)]">{s('loginTelegramConfigured')}</p>
				{/if}
				{#if data.google}
					<a
						href="/auth/google"
						class="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--line)] bg-[var(--bg-2)] px-5 py-3 text-sm font-bold text-[var(--strong)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
					>
						{s('loginGoogle')}
					</a>
				{:else}
					<p class="text-sm text-[var(--muted)]">{s('loginGoogleConfigured')}</p>
				{/if}
			</div>
			<p class="mt-6 flex items-center gap-2 text-xs text-[var(--muted)]">
				<IconSend class="size-4 text-[var(--accent)]" aria-hidden="true" />
				MilitärNews
			</p>
		</div>
	</main>
{/key}
