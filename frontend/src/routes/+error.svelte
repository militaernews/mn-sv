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
	<main class="mx-auto flex max-w-2xl flex-col gap-5 px-4 py-12 sm:px-6">
		<section
			class="about-rise overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm"
		>
			<div class="about-ribbon h-1.5 w-full" aria-hidden="true"></div>
			<div class="p-5 sm:p-7">
				<div class="overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--bg-2)]">
					<ErrorArt {lost} />
				</div>
				<div class="mt-6 flex flex-col items-center gap-2 text-center">
					<span
						class="badge border-none bg-[var(--accent-soft)] font-display text-sm font-bold text-[var(--accent)]"
					>
						{status}
					</span>
					<h1
						class="font-display text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl"
					>
						{title}
					</h1>
					<p class="max-w-lg text-sm leading-relaxed text-[var(--muted)] sm:text-base">{body}</p>
					{#if session}
						<p class="text-xs text-[var(--muted)]">
							{s('errorSession')}: {session.provider} · {session.name} · {plan}
						</p>
					{/if}
				</div>
			</div>
		</section>

		{#if requestId}
			<section
				class="about-rise rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm"
			>
				<p class="font-mono text-[10px] font-bold tracking-widest text-[var(--accent)] uppercase">
					{s('errorRef')}
				</p>
				<p class="mt-1 font-mono text-sm font-bold break-all text-[var(--strong)] select-all">
					{requestId}
				</p>
				<p class="mt-1 text-xs text-[var(--muted)]">{s('errorReportIntro')}</p>
			</section>
		{/if}

		<div class="about-rise flex flex-wrap justify-center gap-2.5">
			<a href="/" class="btn rounded-full btn-primary">
				<IconHouse class="size-4" aria-hidden="true" />
				{s('errorHome')}
			</a>
			{#if !lost}
				<button
					type="button"
					onclick={() => location.reload()}
					class="btn rounded-full btn-outline"
				>
					<IconRotateCcw class="size-4" aria-hidden="true" />
					{s('errorRetry')}
				</button>
			{/if}
			<a
				href={reportLink}
				target="_blank"
				rel="noopener noreferrer"
				class="btn rounded-full btn-outline"
			>
				<IconSend class="size-4" aria-hidden="true" />
				{s('errorReport')}
			</a>
			<button type="button" onclick={copyReport} class="btn rounded-full btn-outline">
				{#if copied}<IconCheck class="size-4" aria-hidden="true" />{:else}<IconCopy
						class="size-4"
						aria-hidden="true"
					/>{/if}
				{copied ? s('errorCopied') : s('errorCopy')}
			</button>
		</div>

		<SiteFooter />
	</main>
{/key}
