<script lang="ts">
	import { onMount } from 'svelte';
	import { building } from '$app/env';
	import { page } from '$app/state';
	import { goto, replaceState } from '$app/navigation';
	import IconStar from '~icons/lucide/star';
	import IconShuffle from '~icons/lucide/shuffle';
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
	import { pinned } from '#lib/socmed/pinned.svelte.js';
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
		// A pinned page moves to the top group instead of appearing twice.
		const rest = (Object.keys(labels) as ToolkitPlatform[])
			.map((id) => ({
				id,
				label: labels[id],
				pages: pages.filter((item) => item.platform === id && !pinned.has(item.id))
			}))
			.filter((group) => group.pages.length > 0);
		const pinnedPages = pages.filter((item) => pinned.has(item.id));
		return pinnedPages.length
			? [{ id: 'pinned', label: m.socmedPinned(), pages: pinnedPages }, ...rest]
			: rest;
	});

	const hits = $derived(searchToolkit(pages, filter));
	const shownHits = $derived(showAll ? hits : hits.slice(0, RESULT_LIMIT));
	const filtering = $derived(filter.trim().length > 0);

	onMount(() => {
		fieldMemory.load();
		pinned.ensureLoaded();
		const stored = readPlatform();
		if (stored && QUICK_PLATFORMS.some((item) => item.id === stored)) platform = stored;
		lastPageId = readLastPage();
	});

	/** Opens a random toolkit page, for when you do not know where to start. */
	function openRandom() {
		const pick = pages[Math.floor(Math.random() * pages.length)];
		if (pick) void goto(pagePath(pick));
	}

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

{#key localeState.value}
	<SeoHead title={m.socmedTitle()} description={m.socmedText()} path="/socmed" />

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 pt-9 pb-16 sm:px-6">
		<header class="max-w-2xl">
			<p class="s-eyebrow">OSINT · {m.socmedTitle()}</p>
			<h1 class="mt-1 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
				{m.socmedTitle()}
			</h1>
			<p class="mt-2 text-sm leading-relaxed text-[var(--muted)] sm:text-base">{m.socmedText()}</p>
			<p class="mt-2 text-xs font-semibold text-[var(--muted)] tabular-nums">
				{m.socmedStats({ tools: String(totalTools), pages: String(pages.length) })}
			</p>
		</header>

		<div class="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
			<section class="s-card" aria-labelledby="quick-search-title">
				<h2 id="quick-search-title" class="s-h2">
					<IconSearch class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{m.socmedSearchTitle()}
				</h2>
				<p class="s-sub">{m.socmedSearchText()}</p>
				<form
					class="mt-4 flex flex-col gap-3"
					onsubmit={(event) => {
						event.preventDefault();
						runQuickSearch();
					}}
				>
					<fieldset class="min-w-0">
						<legend class="sr-only">{m.socmedPlatform()}</legend>
						<div class="s-chips">
							{#each QUICK_PLATFORMS as item (item.id)}
								{const PlatformIcon = $derived(PLATFORM_ICON[item.id] ?? IconGlobe)}
								<label class="s-chip" class:is-on={platform === item.id}>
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
					<div class="s-search-row">
						<label class="sr-only" for="quick-term">{m.socmedSearchPlaceholder()}</label>
						<input
							id="quick-term"
							bind:value={term}
							type="search"
							required
							enterkeyhint="search"
							placeholder={m.socmedSearchPlaceholder()}
							class="s-search-input"
						/>
						<button type="submit" class="s-search-button">
							<IconSearch class="size-4" aria-hidden="true" />
							{m.socmedSearch()}
							<span class="sr-only">({m.socmedNewTab()})</span>
						</button>
					</div>
				</form>
			</section>

			<section class="s-card" aria-labelledby="finder-title">
				<h2 id="finder-title" class="s-h2">
					<IconFilter class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{m.socmedFinderTitle()}
				</h2>
				<p class="s-sub">{m.socmedFinderText()}</p>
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
						class="s-finder-input"
					/>
					{#if filter}
						<button
							type="button"
							onclick={clearFilter}
							aria-label={m.socmedClearFilter()}
							class="s-finder-clear"
						>
							<IconX class="size-4" aria-hidden="true" />
						</button>
					{:else}
						<kbd class="s-kbd" aria-hidden="true">/</kbd>
					{/if}
				</div>
				{#if lastPage && !filtering}
					<a href={pagePath(lastPage)} class="s-last me-2">
						<IconHistory class="size-4 text-[var(--accent)]" aria-hidden="true" />
						{m.socmedContinue({ page: lastPage.title })}
					</a>
				{/if}
				<button type="button" class="s-last" onclick={openRandom}>
					<IconShuffle class="size-4 text-[var(--accent)]" aria-hidden="true" />
					{m.socmedRandom()}
				</button>
			</section>
		</div>

		<a href="/socmed/converters" class="s-converters">
			<span class="s-converters-icon">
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
					<h2 id="results-title" class="s-h2">{m.socmedResults({ count: hits.length })}</h2>
					<button type="button" class="s-clear" onclick={clearFilter}>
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
					<div class="s-empty mt-4">
						<span class="s-empty-icon">
							<IconSearch class="size-5" aria-hidden="true" />
						</span>
						<p class="mt-3 text-sm text-[var(--muted)]">
							{m.socmedNoResults({ query: filter.trim() })}
						</p>
						<button type="button" class="s-clear mt-3" onclick={clearFilter}>
							{m.socmedClearFilter()}
						</button>
					</div>
				{/if}
			</section>
		{:else}
			<section class="mt-8" aria-labelledby="pages-title">
				<h2 id="pages-title" class="s-h2">{m.socmedPages()}</h2>
				<p class="s-sub">{m.socmedPagesText()}</p>
				{#each groups as group (group.id)}
					<div class="mt-6">
						<h3 class="s-group">
							{group.label}
							<span class="s-group-count"
								>{group.pages.reduce((sum, item) => sum + toolCount(item), 0)}</span
							>
							<span class="h-px flex-1 bg-[var(--line)]" aria-hidden="true"></span>
						</h3>
						<ul class="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3">
							{#each group.pages as item, index (item.id)}
								<li class="s-page group" use:reveal={{ y: 14, delay: Math.min(index * 40, 200) }}>
									<a
										href={pagePath(item)}
										data-sveltekit-preload-code="viewport"
										class="flex h-full min-w-0 flex-1 items-center gap-3"
									>
										<span class="s-page-icon">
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
									<button
										type="button"
										class="s-pin"
										aria-pressed={pinned.has(item.id)}
										aria-label={pinned.has(item.id) ? m.socmedUnpin() : m.socmedPin()}
										title={pinned.has(item.id) ? m.socmedUnpin() : m.socmedPin()}
										onclick={() => pinned.toggle(item.id)}
									>
										<IconStar class="size-4" aria-hidden="true" />
									</button>
								</li>
							{/each}
						</ul>
					</div>
				{/each}
			</section>
		{/if}
	</main>
{/key}

<style>
	.s-eyebrow {
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.s-card {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1.15rem 1.25rem;
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
	}
	.s-h2 {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	.s-sub {
		margin-top: 0.25rem;
		font-size: 0.85rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.s-chips {
		display: flex;
		gap: 0.375rem;
		overflow-x: auto;
		padding-bottom: 0.25rem;
		scrollbar-width: none;
	}
	.s-chips::-webkit-scrollbar {
		display: none;
	}
	.s-chip {
		position: relative;
		display: inline-flex;
		flex-shrink: 0;
		cursor: pointer;
		align-items: center;
		gap: 0.375rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		padding: 0.375rem 0.75rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			color 150ms ease;
	}
	.s-chip:hover {
		border-color: var(--accent);
	}
	.s-chip.is-on {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.s-chip:has(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.s-search-row {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.s-search-input {
		height: 2.75rem;
		width: 100%;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0 1rem;
		font-size: 0.9rem;
		color: var(--ink);
	}
	.s-search-input:focus {
		border-color: var(--accent);
		outline: none;
	}
	.s-search-button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		border-radius: 999px;
		background: var(--accent);
		padding: 0 1.25rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent-ink);
	}
	.s-search-button:hover {
		filter: brightness(1.08);
	}
	.s-finder-input {
		height: 2.75rem;
		width: 100%;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0 2.5rem;
		font-size: 0.9rem;
		color: var(--ink);
	}
	.s-finder-input:focus {
		border-color: var(--accent);
		outline: none;
	}
	.s-finder-clear {
		position: absolute;
		top: 50%;
		right: 0.375rem;
		display: grid;
		width: 2rem;
		height: 2rem;
		transform: translateY(-50%);
		place-items: center;
		border-radius: 999px;
		color: var(--muted);
	}
	.s-finder-clear:hover {
		color: var(--accent);
	}
	.s-kbd {
		pointer-events: none;
		position: absolute;
		top: 50%;
		right: 0.75rem;
		transform: translateY(-50%);
		border-radius: 0.375rem;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 0.1rem 0.375rem;
		font-size: 0.65rem;
		font-weight: 600;
		color: var(--muted);
	}
	.s-last {
		margin-top: 0.75rem;
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		padding: 0 1rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink);
		transition:
			border-color 150ms ease,
			color 150ms ease;
	}
	.s-last:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.s-converters {
		margin-top: 1rem;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		border-radius: 1rem;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 0.9rem 1.1rem;
		transition:
			border-color 150ms ease,
			transform 150ms ease,
			box-shadow 150ms ease;
	}
	.s-converters:hover {
		transform: translateY(-1px);
		border-color: var(--accent);
		box-shadow: 0 8px 20px -14px rgb(0 0 0 / 0.4);
	}
	.s-converters-icon {
		display: grid;
		width: 2.5rem;
		height: 2.5rem;
		flex-shrink: 0;
		place-items: center;
		border-radius: 999px;
		background: var(--accent-soft);
		color: var(--accent);
	}
	.s-clear {
		display: inline-flex;
		min-height: 2.25rem;
		align-items: center;
		gap: 0.375rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		padding: 0 0.75rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			border-color 150ms ease,
			color 150ms ease;
	}
	.s-clear:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.s-empty {
		border-radius: 1rem;
		border: 1px dashed var(--line);
		background: var(--card);
		padding: 2rem 1rem;
		text-align: center;
	}
	.s-empty-icon {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		margin: 0 auto;
		place-items: center;
		border-radius: 999px;
		background: var(--accent-soft);
		color: var(--accent);
	}
	.s-group {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.s-group-count {
		border-radius: 999px;
		background: var(--accent-soft);
		padding: 0 0.4rem;
		font-size: 0.65rem;
		font-weight: 800;
		color: var(--accent);
		font-variant-numeric: tabular-nums;
	}
	.s-page {
		display: flex;
		height: 100%;
		min-height: 4rem;
		align-items: center;
		gap: 0.75rem;
		border-radius: 1rem;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 1rem;
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
		transition:
			transform 150ms ease,
			border-color 150ms ease,
			box-shadow 150ms ease;
	}
	.s-page:hover {
		transform: translateY(-2px);
		border-color: var(--accent);
		box-shadow: 0 10px 24px -18px rgb(0 0 0 / 0.5);
	}
	.s-page-icon {
		display: grid;
		width: 2.5rem;
		height: 2.5rem;
		flex-shrink: 0;
		place-items: center;
		border-radius: 999px;
		background: var(--accent-soft);
		color: var(--accent);
	}
	.s-pin {
		display: grid;
		width: 2rem;
		height: 2rem;
		flex-shrink: 0;
		place-items: center;
		border-radius: 999px;
		color: var(--muted);
		transition:
			color 150ms ease,
			background-color 150ms ease,
			transform 150ms ease;
	}
	.s-pin:hover {
		transform: scale(1.08);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.s-pin[aria-pressed='true'] {
		background: color-mix(in srgb, #f5b301 12%, transparent);
		color: #f5b301;
	}
	.s-pin[aria-pressed='true'] :global(svg) {
		fill: currentColor;
	}
	@media (min-width: 40rem) {
		.s-search-row {
			flex-direction: row;
			align-items: center;
			gap: 0.25rem;
			border-radius: 999px;
			border: 1px solid var(--line);
			background: var(--bg-2);
			padding: 0.25rem 0.25rem 0.25rem 1rem;
		}
		.s-search-input {
			height: 2.25rem;
			border: 0;
			background: transparent;
			padding: 0;
		}
		.s-search-button {
			min-height: 2.25rem;
		}
		.s-chips {
			flex-wrap: wrap;
			overflow: visible;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.s-chip,
		.s-page,
		.s-pin,
		.s-converters,
		.s-last,
		.s-clear {
			transition: none;
		}
		.s-page:hover,
		.s-converters:hover {
			transform: none;
		}
	}
</style>
