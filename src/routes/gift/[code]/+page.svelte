<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import IconGift from '~icons/lucide/gift';
	import IconCheck from '~icons/lucide/check';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { page } from '$app/state';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	let state = $state<'loading' | 'done' | 'error'>('loading');

	onMount(async () => {
		try {
			const response = await fetch('/api/gift', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ code: page.params.code })
			});
			state = response.ok ? 'done' : 'error';
		} catch {
			state = 'error';
		}
		if (state === 'done') setTimeout(() => void goto('/profile'), 1200);
	});
</script>

{#key localeState.value}
	<SeoHead title={s('giftTitle')} description={s('giftText')} path="/gift/{page.params.code}" />
	<main class="mx-auto grid max-w-md place-items-center px-4 py-12">
		<div class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-8 text-center shadow-sm">
			<span
				class="mx-auto grid size-14 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"
			>
				{#if state === 'done'}<IconCheck class="size-6" />{:else}<IconGift class="size-6" />{/if}
			</span>
			<h1 class="mt-4 text-xl font-extrabold text-[var(--strong)]">{s('giftTitle')}</h1>
			<p class="mt-2 text-sm text-[var(--muted)]">
				{#if state === 'loading'}{s('giftLoading')}{:else if state === 'done'}{s(
						'giftDone'
					)}{:else}{s('giftError')}{/if}
			</p>
			{#if state === 'error'}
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
