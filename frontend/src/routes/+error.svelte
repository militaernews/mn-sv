<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import IconHouse from '~icons/lucide/house';
	import IconRotateCcw from '~icons/lucide/rotate-ccw';
	import IconSend from '~icons/lucide/send';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import ErrorArt from '#lib/ErrorArt.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { SUPPORT_USERNAME } from '#lib/projects.js';

	const AUTH_BOT = 'MilitaerBot';
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	const status = $derived(page.status || 500);
	const lost = $derived(status === 404);
	const denied = $derived(status === 401 || status === 403);
	const requestId = $derived(
		page.error?.requestId ?? page.error?.message?.match(/ref ([a-z0-9]+)/)?.[1] ?? ''
	);
	const session = $derived(page.error?.session ?? null);
	const plan = $derived(page.error?.plan ?? 'free');
	const title = $derived(
		lost
			? s('errorNotFoundTitle')
			: denied
				? (s('errorNoAccess') ?? s('errorBrokenTitle'))
				: s('errorBrokenTitle')
	);
	const body = $derived(
		lost
			? s('errorNotFoundBody')
			: denied
				? page.error?.message || s('errorDeniedBody') || s('errorBrokenBody')
				: s('errorBrokenBody')
	);

	let copied = $state(false);
	onMount(() => {
		if (!copied) return;
		const timer = setTimeout(() => (copied = false), 2000);
		return () => clearTimeout(timer);
	});

	const report = $derived(
		[
			'MilitärNews error report',
			`Ref: ${requestId || 'n/a'}`,
			`Status: ${status}`,
			`Route: ${page.url.pathname}`,
			`Plan: ${plan}`,
			session ? `Session: ${session.provider} (${session.name})` : 'Session: none'
		].join('\n')
	);
	const reportLink = $derived(
		requestId
			? `https://t.me/${AUTH_BOT}?start=report_${encodeURIComponent(requestId)}`
			: `https://t.me/${AUTH_BOT}`
	);

	async function copyReport() {
		try {
			await navigator.clipboard.writeText(report);
			copied = true;
		} catch {
			copied = false;
		}
	}
</script>

<svelte:head><title>{status} · MilitärNews</title></svelte:head>

{#key localeState.value}
	<main class="mx-auto flex max-w-xl flex-col items-center justify-center gap-6 px-4 py-10">
		<div
			class="w-full rotate-[-1.5deg] overflow-hidden rounded-[18px_10px_16px_8px] border-2 border-[var(--strong)] bg-[var(--card)] shadow-[6px_6px_0_var(--strong)]"
		>
			<ErrorArt {lost} />
		</div>

		<div class="flex flex-col items-center gap-2 text-center">
			<span
				class="rotate-2 rounded-[12px_6px_14px_8px] border-2 border-[var(--strong)] bg-[var(--accent-soft)] px-3 py-1 font-display text-lg font-bold text-[var(--accent)]"
			>
				{status}
			</span>
			<h1 class="font-display text-3xl font-extrabold text-[var(--strong)] sm:text-4xl">{title}</h1>
			<p class="text-base text-[var(--muted)]">{body}</p>
			{#if session}
				<p class="text-xs text-[var(--muted)]">
					{s('errorSession')}: {session.provider} · {session.name} · {plan}
				</p>
			{/if}
		</div>

		{#if requestId}
			<div
				class="w-full rounded-[14px_6px_12px_8px] border-2 border-[var(--strong)] bg-[var(--bg-2)] p-4 shadow-[4px_4px_0_var(--strong)]"
			>
				<p class="font-mono text-[10px] font-bold tracking-widest text-[var(--accent)] uppercase">
					{s('errorRef')}
				</p>
				<p class="mt-1 font-mono text-sm font-bold break-all text-[var(--strong)] select-all">
					{requestId}
				</p>
				<p class="mt-1 text-xs text-[var(--muted)]">{s('errorReportIntro')}</p>
			</div>
		{/if}

		<div class="flex flex-wrap justify-center gap-3">
			<a
				href="/"
				class="inline-flex items-center gap-2 rounded-[14px_6px_12px_8px] border-2 border-[var(--strong)] bg-[var(--accent)] px-5 py-2 font-display font-bold text-[var(--accent-ink)] shadow-[4px_4px_0_var(--strong)] transition hover:-translate-y-0.5"
			>
				<IconHouse class="size-5" aria-hidden="true" />
				{s('errorHome')}
			</a>
			{#if !lost}
				<button
					type="button"
					onclick={() => location.reload()}
					class="inline-flex items-center gap-2 rounded-[14px_6px_12px_8px] border-2 border-[var(--strong)] bg-[var(--card)] px-5 py-2 font-display font-bold text-[var(--strong)] shadow-[4px_4px_0_var(--strong)] transition hover:-translate-y-0.5"
				>
					<IconRotateCcw class="size-5" aria-hidden="true" />
					{s('errorRetry')}
				</button>
			{/if}
			<a
				href={reportLink}
				target="_blank"
				rel="noopener noreferrer"
				class="inline-flex items-center gap-2 rounded-[14px_6px_12px_8px] border-2 border-[var(--strong)] bg-[var(--card)] px-5 py-2 font-display font-bold text-[var(--strong)] shadow-[4px_4px_0_var(--strong)] transition hover:-translate-y-0.5"
			>
				<IconSend class="size-5" aria-hidden="true" />
				{s('errorReport')}
			</a>
			<button
				type="button"
				onclick={copyReport}
				class="inline-flex items-center gap-2 rounded-[14px_6px_12px_8px] border-2 border-[var(--strong)] bg-[var(--card)] px-5 py-2 font-display font-bold text-[var(--strong)] shadow-[4px_4px_0_var(--strong)] transition hover:-translate-y-0.5"
			>
				{#if copied}<IconCheck class="size-5" aria-hidden="true" />{:else}<IconCopy
						class="size-5"
						aria-hidden="true"
					/>{/if}
				{copied ? s('errorCopied') : s('errorCopy')}
			</button>
		</div>
		<SiteFooter />
	</main>
{/key}
