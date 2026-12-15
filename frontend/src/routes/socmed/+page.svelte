<script lang="ts">
	import { onMount } from 'svelte';
	import { building } from '$app/env';
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconSearch from '~icons/lucide/search';
	import IconFilter from '~icons/lucide/filter';
	import IconX from '~icons/lucide/x';
	import IconHistory from '~icons/lucide/history';
	import IconTwitter from '~icons/lucide/twitter';
	import IconSend from '~icons/lucide/send';
	import IconFacebook from '~icons/lucide/facebook';
	import IconInstagram from '~icons/lucide/instagram';
	import IconMusic from '~icons/lucide/music-2';
	import IconYoutube from '~icons/lucide/youtube';
	import IconMessage from '~icons/lucide/message-circle';
	import IconGlobe from '~icons/lucide/globe';
	import IconRuler from '~icons/lucide/ruler';
	import SeoHead from '#lib/SeoHead.svelte';
	import ToolLogo from '#lib/ToolLogo.svelte';
	import { reveal } from '#lib/reveal.js';
	import ToolCard from '#lib/socmed/ToolCard.svelte';
	import PageIcon from '#lib/socmed/PageIcon.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { TOOLKIT } from '#lib/socmed/toolkit.js';
	import {
		DEFAULT_QUICK_PLATFORM,
		QUICK_PLATFORMS,
		pagePath,
		quickSearchUrl,
		searchToolkit,
		toolAnchor,
		toolCount
	} from '#lib/socmed/search.js';
	import {
		fieldMemory,
		readLastPage,
		readPlatform,
		rememberPlatform
	} from '#lib/socmed/memory.svelte.js';
	import type { ToolkitPlatform } from '#lib/socmed/types.js';

	const RESULT_LIMIT = 24;
	/** A recognisable mark for each quick-search platform. */
	const PLATFORM_ICON: Record<string, typeof IconGlobe> = {
		x: IconTwitter,
		telegram: IconSend,
		facebook: IconFacebook,
		instagram: IconInstagram,
		tiktok: IconMusic,
		youtube: IconYoutube,
		reddit: IconMessage,
		web: IconGlobe
	};

	let term = $state('');
	let platform = $state(DEFAULT_QUICK_PLATFORM);
	// Search params are unavailable while prerendering the page to a static file.
	let filter = $state(building ? '' : (page.url.searchParams.get('q') ?? ''));
	let showAll = $state(false);
	let lastPageId = $state<string | null>(null);
	let filterInput = $state<HTMLInputElement>();

	const pages = TOOLKIT.filter((item) => item.sections.length > 0);
	const totalTools = pages.reduce((sum, item) => sum + toolCount(item), 0);
	const lastPage = $derived(
		lastPageId
			? pages.find((item) => item.id.toLowerCase() === lastPageId?.toLowerCase())
			: undefined
	);

	const groups = $derived.by(() => {
		const labels: Record<ToolkitPlatform, string> = {
			social: m.socmedPlatformSocial(),
			search: m.socmedPlatformSearch(),
			video: m.socmedPlatformVideo(),
			identity: m.socmedPlatformIdentity(),
			other: m.socmedPlatformOther()
		};
		return (Object.keys(labels) as ToolkitPlatform[])
			.map((id) => ({ id, label: labels[id], pages: pages.filter((item) => item.platform === id) }))
			.filter((group) => group.pages.length > 0);
	});

	const hits = $derived(searchToolkit(pages, filter));
	const shownHits = $derived(showAll ? hits : hits.slice(0, RESULT_LIMIT));
	const filtering = $derived(filter.trim().length > 0);

	onMount(() => {
		fieldMemory.load();
		const stored = readPlatform();
		if (stored && QUICK_PLATFORMS.some((item) => item.id === stored)) platform = stored;
		lastPageId = readLastPage();
	});

	function choosePlatform(id: string) {
		platform = id;
		rememberPlatform(id);
	}

	function runQuickSearch() {
		const url = quickSearchUrl(term, platform);
		if (url) window.open(url, '_blank', 'noopener');
	}

	/** Keep the filter in the address bar so a search can be shared or restored. */
	let urlTimer: ReturnType<typeof setTimeout> | undefined;
	function syncFilter() {
		showAll = false;
		// Browsers throttle history updates, so write the URL once typing pauses.
		clearTimeout(urlTimer);
		urlTimer = setTimeout(() => {
			const url = new URL(page.url.href);
			if (filter.trim()) url.searchParams.set('q', filter.trim());
			else url.searchParams.delete('q');
			try {
				replaceState(url, page.state);
			} catch {
				// router not ready yet; the filter still applies
			}
		}, 250);
	}
	$effect(() => () => clearTimeout(urlTimer));

	function clearFilter() {
		filter = '';
		syncFilter();
		filterInput?.focus();
	}

	function onKeydown(event: KeyboardEvent) {
		const target = event.target as HTMLElement | null;
		const typing = target?.closest('input, textarea, select, [contenteditable="true"]');
		if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey) {
			event.preventDefault();
			filterInput?.focus();
		} else if (event.key === 'Escape' && target === filterInput && filter) {
			clearFilter();
		}
	}
</script>

<svelte:window onkeydown={onKeydown} />

{#key localeState.value}
	<SeoHead title={m.socmedTitle()} description={m.socmedText()} path="/socmed" />

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 py-8 sm:px-6 sm:py-10">
		<header class="max-w-2xl" use:reveal={{ y: 18 }}>
			<ToolLogo id="socmed" />
			<h1 class="mt-4 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
				{m.socmedTitle()}
			</h1>
			<p class="mt-3 text-base leading-relaxed text-[var(--muted)]">{m.socmedText()}</p>
			<p class="mt-2 text-xs font-semibold text-[var(--muted)] tabular-nums">
				{m.socmedStats({ tools: String(totalTools), pages: String(pages.length) })}
			</p>
		</header>

		<div class="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
			<section
				aria-labelledby="quick-search-title"
				class="min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm"
			>
				<h2
					id="quick-search-title"
					class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
				>
					<IconSearch class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{m.socmedSearchTitle()}
				</h2>
				<p class="mt-1 text-sm text-[var(--muted)]">{m.socmedSearchText()}</p>
				<form
					class="mt-4 flex flex-col gap-3"
					onsubmit={(event) => {
						event.preventDefault();
						runQuickSearch();
					}}
				>
					<fieldset class="min-w-0">
						<legend class="sr-only">{m.socmedPlatform()}</legend>
						<div
							class="-mx-1 flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden"
						>
							{#each QUICK_PLATFORMS as item (item.id)}
								{@const PlatformIcon = PLATFORM_ICON[item.id] ?? IconGlobe}
								<label
									class="relative inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--accent)] {platform ===
									item.id
										? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
										: 'border-[var(--line)] text-[var(--muted)] hover:border-[var(--accent)]'}"
								>
									<input
										type="radio"
										name="platform"
										value={item.id}
										checked={platform === item.id}
										onchange={() => choosePlatform(item.id)}
										class="sr-only"
									/>
									<PlatformIcon class="size-3.5" aria-hidden="true" />
									{item.id === 'web' ? m.socmedPlatformWeb() : item.label}
								</label>
							{/each}
						</div>
					</fieldset>
					<div
						class="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-1 sm:rounded-full sm:border sm:border-[var(--line)] sm:bg-[var(--bg-2)] sm:py-1 sm:pr-1 sm:pl-4 sm:focus-within:border-[var(--accent)]"
					>
						<label class="sr-only" for="quick-term">{m.socmedSearchPlaceholder()}</label>
						<input
							id="quick-term"
							bind:value={term}
							type="search"
							required
							enterkeyhint="search"
							placeholder={m.socmedSearchPlaceholder()}
							class="input h-11 w-full rounded-full border-[var(--line)] bg-[var(--bg-2)] sm:h-9 sm:border-0 sm:bg-transparent sm:px-0 sm:focus:outline-none"
						/>
						<button
							type="submit"
							class="btn min-h-11 rounded-full border-none bg-[var(--accent)] px-5 text-[var(--accent-ink)] hover:brightness-110 sm:min-h-9"
						>
							<IconSearch class="size-4" aria-hidden="true" />
							{m.socmedSearch()}
							<span class="sr-only">({m.socmedNewTab()})</span>
						</button>
					</div>
				</form>
			</section>

			<section
				aria-labelledby="finder-title"
				class="min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm"
			>
				<h2
					id="finder-title"
					class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
				>
					<IconFilter class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{m.socmedFinderTitle()}
				</h2>
				<p class="mt-1 text-sm text-[var(--muted)]">{m.socmedFinderText()}</p>
				<div class="relative mt-4">
					<label class="sr-only" for="tool-filter">{m.socmedFinderTitle()}</label>
					<input
						id="tool-filter"
						bind:this={filterInput}
						bind:value={filter}
						oninput={syncFilter}
						type="search"
						autocomplete="off"
						aria-keyshortcuts="/"
						placeholder={m.socmedFinderPlaceholder()}
						class="input h-11 w-full rounded-full border-[var(--line)] bg-[var(--bg-2)] pr-10"
					/>
					{#if filter}
						<button
							type="button"
							onclick={clearFilter}
							aria-label={m.socmedClearFilter()}
							class="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-full text-[var(--muted)] hover:text-[var(--accent)]"
						>
							<IconX class="size-4" aria-hidden="true" />
						</button>
					{:else}
						<kbd
							class="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md border border-[var(--line)] bg-[var(--card)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--muted)] sm:inline-block"
							aria-hidden="true">/</kbd
						>
					{/if}
				</div>
				{#if lastPage && !filtering}
					<a
						href={pagePath(lastPage)}
						class="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--line)] px-4 text-sm font-semibold text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
					>
						<IconHistory class="size-4 text-[var(--accent)]" aria-hidden="true" />
						{m.socmedContinue({ page: lastPage.title })}
					</a>
				{/if}
			</section>
		</div>

		<a
			href="/socmed/converters"
			class="mt-6 flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-md motion-reduce:hover:translate-y-0"
		>
			<span
				class="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]"
			>
				<IconRuler class="size-5" aria-hidden="true" />
			</span>
			<span class="min-w-0 flex-1">
				<strong class="block text-sm font-extrabold text-[var(--strong)]">{m.convTitle()}</strong>
				<span class="mt-0.5 block text-xs text-[var(--muted)]">{m.convLead()}</span>
			</span>
			<IconArrowRight class="size-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
		</a>

		<p class="sr-only" aria-live="polite">
			{filtering ? m.socmedResults({ count: hits.length }) : ''}
		</p>

		{#if filtering}
			<section class="mt-8" aria-labelledby="results-title">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<h2 id="results-title" class="text-lg font-extrabold text-[var(--strong)]">
						{m.socmedResults({ count: hits.length })}
					</h2>
					<button
						type="button"
						class="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--line)] px-3 text-xs font-bold text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
						onclick={clearFilter}
					>
						<IconX class="size-3.5" aria-hidden="true" />
						{m.socmedClearFilter()}
					</button>
				</div>
				{#if hits.length}
					<div class="mt-4 grid gap-3 md:grid-cols-2">
						{#each shownHits as hit (hit.page.id + hit.sectionIndex + '-' + hit.toolIndex)}
							<ToolCard
								tool={hit.tool}
								pageId={hit.page.id}
								context={hit.page.sections.length > 1
									? `${hit.page.title} · ${hit.section}`
									: hit.page.title}
								contextHref="{pagePath(hit.page)}#{toolAnchor(hit.sectionIndex, hit.toolIndex)}"
							/>
						{/each}
					</div>
					{#if hits.length > shownHits.length}
						<button
							type="button"
							class="btn btn-outline btn-sm mt-4 min-h-11 rounded-full"
							onclick={() => (showAll = true)}
						>
							{m.socmedShowAll({ count: hits.length })}
						</button>
					{/if}
				{:else}
					<div
						class="mt-4 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--card)] p-8 text-center"
					>
						<span
							class="mx-auto grid size-11 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]"
						>
							<IconSearch class="size-5" aria-hidden="true" />
						</span>
						<p class="mt-3 text-sm text-[var(--muted)]">
							{m.socmedNoResults({ query: filter.trim() })}
						</p>
						<button
							type="button"
							class="btn btn-outline btn-sm mt-3 min-h-11 rounded-full"
							onclick={clearFilter}
						>
							{m.socmedClearFilter()}
						</button>
					</div>
				{/if}
			</section>
		{:else}
			<section class="mt-8" aria-labelledby="pages-title">
				<h2 id="pages-title" class="text-lg font-extrabold text-[var(--strong)]">
					{m.socmedPages()}
				</h2>
				<p class="mt-1 text-sm text-[var(--muted)]">{m.socmedPagesText()}</p>
				{#each groups as group (group.id)}
					<div class="mt-6">
						<h3
							class="mb-3 flex items-center gap-2 text-xs font-bold tracking-widest text-[var(--accent)] uppercase"
						>
							{group.label}
							<span
								class="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[0.65rem] font-extrabold tabular-nums"
								>{group.pages.reduce((sum, item) => sum + toolCount(item), 0)}</span
							>
							<span class="h-px flex-1 bg-[var(--line)]" aria-hidden="true"></span>
						</h3>
						<ul class="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3">
							{#each group.pages as item, index (item.id)}
								<li use:reveal={{ y: 14, delay: Math.min(index * 40, 200) }}>
									<a
										href={pagePath(item)}
										data-sveltekit-preload-code="viewport"
										class="group flex h-full min-h-16 items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-md motion-reduce:hover:translate-y-0"
									>
										<span
											class="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]"
										>
											<PageIcon page={item} />
										</span>
										<span class="min-w-0 flex-1">
											<strong class="block truncate text-sm font-extrabold text-[var(--strong)]">
												{item.title}
											</strong>
											<span class="mt-0.5 block truncate text-xs text-[var(--muted)]">
												{m.socmedToolCount({ count: toolCount(item) })}
												{#if item.sections.length > 1}
													· {item.sections.map((section) => section.title).join(', ')}
												{/if}
											</span>
										</span>
										<IconArrowRight
											class="size-4 shrink-0 text-[var(--accent)] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
											aria-hidden="true"
										/>
									</a>
								</li>
							{/each}
						</ul>
					</div>
				{/each}
			</section>
		{/if}
	</main>
{/key}
