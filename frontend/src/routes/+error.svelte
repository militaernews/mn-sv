<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { page } from '$app/state';
	import IconHouse from '~icons/lucide/house';
	import IconRotateCcw from '~icons/lucide/rotate-ccw';
	import IconSend from '~icons/lucide/send';
	import ErrorArt from '#lib/ErrorArt.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';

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
	const reportLink = $derived(
		requestId
			? `https://t.me/${AUTH_BOT}?start=report_${encodeURIComponent(requestId)}`
			: `https://t.me/${AUTH_BOT}`
	);
</script>

<svelte:head><title>{status} · MilitärNews</title></svelte:head>

{#key localeState.value}
	<main class="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-6 pb-2 sm:px-6 sm:pt-8">
		<section
			class="about-rise overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm"
		>
			<div class="about-ribbon h-1.5 w-full" aria-hidden="true"></div>
			<div class="p-4 sm:p-5">
				<div
					class="h-24 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--bg-2)] sm:h-28"
				>
					<ErrorArt {lost} />
				</div>

				<div class="mt-4 flex flex-col items-center gap-1.5 text-center">
					<div class="flex flex-wrap items-center justify-center gap-2">
						<span
							class="badge border-none bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]"
						>
							{status}
						</span>
						<h1
							class="font-display text-xl font-extrabold tracking-tight text-[var(--strong)] sm:text-2xl"
						>
							{title}
						</h1>
					</div>
					<p class="max-w-md text-sm leading-relaxed text-[var(--muted)]">{body}</p>
					{#if session}
						<p class="text-xs text-[var(--muted)]">
							{s('errorSession')}: {session.provider} · {session.name} · {plan}
						</p>
					{/if}
					{#if requestId}
						<p class="font-mono text-[11px] text-[var(--muted)]">
							{s('errorRef')}:
							<span class="font-bold text-[var(--strong)] select-all">{requestId}</span>
						</p>
					{/if}
				</div>

				<div class="mt-4 flex flex-wrap justify-center gap-2">
					<a href="/" class="btn btn-primary btn-sm rounded-full">
						<IconHouse class="size-4" aria-hidden="true" />
						{s('errorHome')}
					</a>
					{#if !lost}
						<button
							type="button"
							onclick={() => location.reload()}
							class="btn btn-outline btn-sm rounded-full"
						>
							<IconRotateCcw class="size-4" aria-hidden="true" />
							{s('errorRetry')}
						</button>
					{/if}
					<a
						href={reportLink}
						target="_blank"
						rel="noopener noreferrer"
						class="btn btn-outline btn-sm rounded-full"
					>
						<IconSend class="size-4" aria-hidden="true" />
						{s('errorReport')}
					</a>
				</div>
			</div>
		</section>

		<SiteFooter />
	</main>
{/key}
