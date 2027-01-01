<script lang="ts">
	import { page } from '$app/state';
	import IconBookOpen from '~icons/lucide/book-open';
	import IconHouse from '~icons/lucide/house';
	import IconRotateCcw from '~icons/lucide/rotate-ccw';
	import IconSearch from '~icons/lucide/search';
	import IconSend from '~icons/lucide/send';
	import IconWifiOff from '~icons/lucide/wifi-off';
	import ErrorArt from '#lib/ErrorArt.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { openPalette } from '#lib/CommandPalette.svelte';
	import { SITE_PAGES } from '#lib/sitePages.js';
	import { closestPages } from '#lib/suggest.js';
	import { viewer } from '#lib/viewer.svelte.js';

	const AUTH_BOT = 'MilitaerBot';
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
			? m.errorNotFoundTitle()
			: denied
				? (m.errorNoAccess() ?? m.errorBrokenTitle())
				: m.errorBrokenTitle()
	);
	const body = $derived(
		lost
			? m.errorNotFoundBody()
			: denied
				? page.error?.message || m.errorDeniedBody() || m.errorBrokenBody()
				: m.errorBrokenBody()
	);

	/** Where a visitor without a page can go: what looks like the address first, else the sections. */
	const open = $derived(
		SITE_PAGES.filter(
			(entry) =>
				entry.href !== '/' &&
				(entry.need !== 'session' || viewer.signedIn) &&
				(entry.need !== 'admin' || viewer.isAdmin)
		)
	);
	const close = $derived(closestPages(page.url.pathname, open));
	const suggestions = $derived(
		close.length ? close : open.filter((entry) => entry.rail === 'main').slice(0, 4)
	);
	/** The words of the address, ready for the search field. */
	const words = $derived(
		(page.url.pathname.split('/').findLast(Boolean) ?? '').replace(/[-_.]+/g, ' ')
	);
	let pointed = $state(-1);

	let offline = $state(false);
	$effect(() => {
		offline = !navigator.onLine;
		const back = () => {
			// Only a page that failed for want of a connection is worth loading again.
			if (offline) location.reload();
		};
		const gone = () => (offline = true);
		window.addEventListener('online', back);
		window.addEventListener('offline', gone);
		return () => {
			window.removeEventListener('online', back);
			window.removeEventListener('offline', gone);
		};
	});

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
			class="min-w-0 motion-safe:animate-[about-rise_.55s_ease-out_both] motion-reduce:animate-none rounded-card border border-line bg-card overflow-hidden shadow-sm"
		>
			<div
				class="h-1.5 w-full bg-[linear-gradient(90deg,var(--accent),var(--strong),var(--accent),var(--ink),var(--accent))] bg-[length:300%_100%] motion-safe:animate-[about-flow_14s_ease-in-out_infinite] motion-reduce:animate-none"
				aria-hidden="true"
			></div>
			<div class="p-4 sm:p-5">
				<div class="h-36 overflow-hidden rounded-xl border border-line bg-page-2 sm:h-44">
					<ErrorArt {lost} blips={lost ? suggestions.length : 4} active={pointed} />
				</div>

				<div class="mt-4 flex flex-col items-center gap-1.5 text-center">
					<div class="flex flex-wrap items-center justify-center gap-2">
						<span
							class="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-0.5 text-[0.8125rem] font-bold text-accent"
						>
							{status}
						</span>
						<h1 class="font-display text-xl font-extrabold tracking-tight text-strong sm:text-2xl">
							{title}
						</h1>
					</div>
					<p class="max-w-md text-sm leading-relaxed text-muted">{body}</p>
					{#if offline}
						<p
							class="mt-1 inline-flex items-center gap-2 rounded-full bg-page-2 px-3 py-1.5 text-sm font-semibold text-strong"
							role="status"
						>
							<IconWifiOff class="size-4 shrink-0" aria-hidden="true" />
							{m.errorOffline()}
						</p>
					{/if}
					{#if session}
						<p class="text-xs text-muted">
							{m.errorSession()}: {session.provider} · {session.name} · {plan}
						</p>
					{/if}
					{#if requestId}
						<p class="font-mono text-[11px] text-muted">
							{m.errorRef()}:
							<span class="font-bold text-strong select-all">{requestId}</span>
						</p>
					{/if}
				</div>

				{#if lost}
					<nav class="mt-5" aria-labelledby="suggest-title">
						<h2 id="suggest-title" class="text-xs font-bold tracking-widest text-muted uppercase">
							{close.length ? m.errorSuggest() : m.errorPopular()}
						</h2>
						<ul class="mt-2 grid gap-2 sm:grid-cols-2">
							{#each suggestions as entry, index (entry.href)}
								{const Icon = $derived(entry.icon)}
								<li>
									<a
										href={entry.href}
										class="flex min-h-[3.25rem] items-center gap-3 rounded-[0.9rem] border border-line px-[0.8rem] py-2 transition-[border-color,background-color] duration-150 hover:border-accent hover:bg-accent-soft focus-visible:border-accent focus-visible:bg-accent-soft motion-reduce:transition-none"
										onpointerenter={() => (pointed = index)}
										onpointerleave={() => (pointed = -1)}
										onfocus={() => (pointed = index)}
										onblur={() => (pointed = -1)}
									>
										<Icon class="size-5 shrink-0 text-accent" aria-hidden="true" />
										<span class="min-w-0">
											<span class="block truncate font-bold text-strong">{entry.label()}</span>
											<span class="block truncate text-xs text-muted">{entry.href}</span>
										</span>
									</a>
								</li>
							{/each}
						</ul>
					</nav>
				{/if}

				<div class="mt-5 flex flex-wrap justify-center gap-2">
					<a
						href="/"
						class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					>
						<IconHouse class="size-4" aria-hidden="true" />
						{m.errorHome()}
					</a>
					{#if lost}
						<button
							type="button"
							onclick={() => openPalette(words)}
							class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
						>
							<IconSearch class="size-4" aria-hidden="true" />
							{m.errorSearch()}
						</button>
					{:else}
						<button
							type="button"
							onclick={() => location.reload()}
							class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
						>
							<IconRotateCcw class="size-4" aria-hidden="true" />
							{m.errorRetry()}
						</button>
					{/if}
					{#if offline}
						<a
							href="/offline.html"
							data-sveltekit-reload
							class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
						>
							<IconBookOpen class="size-4" aria-hidden="true" />
							{m.connSaved()}
						</a>
					{/if}
					<a
						href={reportLink}
						target="_blank"
						rel="noopener noreferrer"
						class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					>
						<IconSend class="size-4" aria-hidden="true" />
						{m.errorReport()}
					</a>
				</div>
			</div>
		</section>
	</main>
{/key}
