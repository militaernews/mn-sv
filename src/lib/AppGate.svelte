<script lang="ts">
	/** Paid-app gate: admin or Pro/Max pass required; Pro has a rolling 24-hour quota. */
	import type { Snippet } from 'svelte';
	import IconLock from '~icons/lucide/lock';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import { onMount } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { getInitData, openExternal } from '#lib/telegram.js';

	let { app, children }: { app: string; children: Snippet } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	type Usage = {
		access: { plan: string } | null;
		usage: { used: number; limit: number; unlimited: boolean };
	};
	let gateState = $state<'loading' | 'allowed' | 'locked'>('loading');
	let usage = $state<Usage['usage']>({ used: 0, limit: 0, unlimited: false });
	let plan = $state('');
	let signedIn = $state(false);

	async function check() {
		try {
			const me = await fetch('/api/me').then((response) => response.json());
			signedIn = Boolean(me.user);
		} catch {
			signedIn = false;
		}
		const response = await fetch('/api/usage');
		const data = (await response.json()) as Usage;
		plan = data.access?.plan ?? '';
		usage = data.usage;
		if (!data.access && getInitData()) {
			await fetch('/api/telegram/session', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ initData: getInitData() })
			});
			return check();
		}
		if (!data.access) {
			gateState = 'locked';
			return;
		}
		const taken = await fetch('/api/usage', { method: 'POST' }).then((r) => r.json());
		if (!taken.allowed) {
			gateState = 'locked';
			return;
		}
		usage = taken;
		gateState = 'allowed';
	}

	onMount(check);

	const loginHref = $derived(
		`/login?next=${encodeURIComponent(typeof window === 'undefined' ? '/' : window.location.pathname)}`
	);
</script>

{#key localeState.value}
	{#if gateState === 'loading'}
		<div class="grid min-h-60 place-items-center text-sm text-[var(--muted)]">
			{s('gateChecking')}
		</div>
	{:else if gateState === 'locked'}
		<div
			class="mx-auto mt-12 max-w-md rounded-2xl border border-[var(--line)] bg-[var(--card)] p-8 text-center shadow-sm"
		>
			<span
				class="mx-auto grid size-12 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"
			>
				<IconLock class="size-6" aria-hidden="true" />
			</span>
			<h1 class="mt-4 text-2xl font-extrabold text-[var(--strong)]">
				{signedIn ? s('gateUpgradeTitle') : s('gateTitle')}
			</h1>
			<p class="mt-2 text-sm text-[var(--muted)]">
				{signedIn ? s('gateUpgradeText') : s('gateText')}
			</p>
			<a
				href={signedIn ? '/profile' : loginHref}
				onclick={(event) => {
					if (!signedIn && getInitData()) {
						event.preventDefault();
						openExternal(loginHref);
					}
				}}
				class="mt-6 inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-[var(--accent-ink)]"
			>
				{signedIn ? s('gateUpgrade') : s('navLogin')}
				<IconArrowRight class="size-4" aria-hidden="true" />
			</a>
		</div>
	{:else}
		{#if plan === 'pro' && !usage.unlimited}
			<p class="mx-auto mt-3 max-w-6xl px-4 text-xs text-[var(--muted)]">
				{s('gateRemaining')}: {Math.max(0, usage.limit - usage.used)} / {usage.limit}
			</p>
		{/if}
		{@render children()}
	{/if}
{/key}
