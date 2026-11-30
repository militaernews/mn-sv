<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import IconLoader from '~icons/lucide/loader-circle';
	import IconSend from '~icons/lucide/send';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { getInitData } from '#lib/telegram.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	let status = $state<'loading' | 'browser' | 'error' | 'done'>('loading');

	onMount(async () => {
		const initData = getInitData();
		if (!initData) {
			status = 'browser';
			return;
		}
		try {
			const response = await fetch('/api/telegram/webapp', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ initData })
			});
			if (!response.ok) {
				status = 'error';
				return;
			}
			const raw = new URLSearchParams(window.location.search).get('next') || '/profile';
			const next = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/profile';
			status = 'done';
			await goto(next);
		} catch {
			status = 'error';
		}
	});

	const botLink = 'https://t.me/MilitaerBot?start=webapp';
</script>

{#key localeState.value}
	<SeoHead title={s('webappTitle')} description={s('webappText')} path="/auth/webapp" />
	<main class="mx-auto grid max-w-md place-items-center px-4 py-12">
		<div class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-8 text-center shadow-sm">
			<span
				class="mx-auto grid size-14 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"
			>
				{#if status === 'loading'}
					<IconLoader class="size-6 animate-spin" aria-hidden="true" />
				{:else}
					<IconSend class="size-6" aria-hidden="true" />
				{/if}
			</span>
			<h1 class="mt-4 text-xl font-extrabold text-[var(--strong)]">{s('webappTitle')}</h1>
			<p class="mt-2 text-sm text-[var(--muted)]">
				{#if status === 'loading'}
					{s('webappLoading')}
				{:else if status === 'done'}
					{s('webappDone')}
				{:else if status === 'error'}
					{s('webappError')}
				{:else}
					{s('webappBrowser')}
				{/if}
			</p>
			{#if status !== 'loading' && status !== 'done'}
				<a
					href={botLink}
					target="_blank"
					rel="noopener noreferrer"
					class="mt-6 inline-flex items-center gap-2 rounded-full bg-[#24A1DE] px-5 py-2.5 text-sm font-bold text-white"
				>
					{s('webappOpenBot')}
				</a>
			{/if}
		</div>
		<SiteFooter />
	</main>
{/key}
