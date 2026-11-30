<script lang="ts">
	import { onMount } from 'svelte';
	import IconShield from '~icons/lucide/shield';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { getInitData } from '#lib/telegram.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	let stats: {
		github: { stars: number; forks: number; issues: number };
		channels: number;
		projects: number;
		docs: number;
		subscriptions: {
			active: number;
			pro: number;
			max: number;
			stars: number;
			renewals: number;
			expiring7d: number;
			new7d: number;
			mcpCalls: number;
			mcpExports: number;
			payments: number;
		};
	} | null = $state(null);

	onMount(async () => {
		const response = await fetch('/api/admin/stats', {
			headers: { 'x-telegram-init-data': getInitData() }
		});
		if (response.ok) stats = await response.json();
	});
</script>

{#if stats}
	{#key localeState.value}
		<section class="mt-10 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5">
			<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
				<IconShield class="size-5 text-[var(--accent)]" />
				{s('adminStatsTitle')}
			</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">{s('adminStatsText')}</p>
			<ul class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
				<li class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]">{stats.github.stars}</strong><span
						class="text-xs text-[var(--muted)]">{s('adminStars')}</span
					>
				</li>
				<li class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]">{stats.github.forks}</strong><span
						class="text-xs text-[var(--muted)]">{s('adminForks')}</span
					>
				</li>
				<li class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]">{stats.github.issues}</strong><span
						class="text-xs text-[var(--muted)]">{s('adminIssues')}</span
					>
				</li>
				<li class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]">{stats.channels}</strong><span
						class="text-xs text-[var(--muted)]">{s('adminChannels')}</span
					>
				</li>
				<li class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]">{stats.projects}</strong><span
						class="text-xs text-[var(--muted)]">{s('adminProjects')}</span
					>
				</li>
				<li class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]">{stats.docs}</strong><span
						class="text-xs text-[var(--muted)]">{s('adminDocs')}</span
					>
				</li>
			</ul>

			<h3 class="mt-7 text-base font-extrabold text-[var(--strong)]">{s('adminSubsTitle')}</h3>
			<ul class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
				<li class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]">{stats.subscriptions.active}</strong>
					<span class="text-xs text-[var(--muted)]">{s('adminSubsActive')}</span>
				</li>
				<li class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]"
						>{stats.subscriptions.pro} / {stats.subscriptions.max}</strong
					>
					<span class="text-xs text-[var(--muted)]">{s('adminSubsPro')} / {s('adminSubsMax')}</span>
				</li>
				<li class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]">{stats.subscriptions.stars}</strong>
					<span class="text-xs text-[var(--muted)]">{s('adminSubsRevenue')}</span>
				</li>
				<li class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]">{stats.subscriptions.renewals}</strong
					>
					<span class="text-xs text-[var(--muted)]">{s('adminSubsRenewals')}</span>
				</li>
				<li class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]"
						>{stats.subscriptions.expiring7d}</strong
					>
					<span class="text-xs text-[var(--muted)]">{s('adminSubsExpiring')}</span>
				</li>
				<li class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]"
						>{stats.subscriptions.mcpExports}</strong
					>
					<span class="text-xs text-[var(--muted)]">{s('adminSubsMcp')}</span>
				</li>
			</ul>
			<p class="mt-2 text-xs text-[var(--muted)]">{s('adminSubsNote')}</p>
			<a
				href="/admin"
				class="mt-4 inline-block text-sm font-bold text-[var(--accent)] hover:underline"
			>
				{s('adminTitle')} →
			</a>
		</section>
	{/key}
{/if}
