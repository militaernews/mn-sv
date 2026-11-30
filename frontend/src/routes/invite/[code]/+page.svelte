<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { enhance } from '$app/forms';
	import IconUserCheck from '~icons/lucide/user-check';
	import IconKeyRound from '~icons/lucide/key-round';
	import IconArrowLeft from '~icons/lucide/arrow-left';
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
</script>

{#key localeState.value}
	<SeoHead title={ogTitle} description={ogDescription} path="/invite/{data.code}" />
	<main class="mx-auto max-w-lg px-4 py-12">
		<a
			href="/"
			class="inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--accent)]"
		>
			<IconArrowLeft class="size-4" aria-hidden="true" /> MilitärNews
		</a>
		<div class="mt-8 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm sm:p-8">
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
		<SiteFooter />
	</main>
{/key}
