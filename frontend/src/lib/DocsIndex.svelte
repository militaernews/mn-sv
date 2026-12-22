<script lang="ts">
	/** The docs overview: every guide, how far each has been read, and a search that also looks
	 *  inside the guides. */
	import { untrack } from 'svelte';
	import { flip } from 'svelte/animate';
	import { fade } from 'svelte/transition';
	import { building } from '$app/env';
	import { page } from '$app/state';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconBookOpen from '~icons/lucide/book-open';
	import IconBot from '~icons/lucide/bot';
	import IconCheck from '~icons/lucide/check';
	import IconCompass from '~icons/lucide/compass';
	import IconHelp from '~icons/lucide/circle-help';
	import IconLayers from '~icons/lucide/layout-grid';
	import IconPlug from '~icons/lucide/plug';
	import IconRotate from '~icons/lucide/rotate-ccw';
	import IconSearch from '~icons/lucide/search';
	import IconText from '~icons/lucide/text-search';
	import IconX from '~icons/lucide/x';
	import DocIcon from './DocIcon.svelte';
	import FilterChips from './FilterChips.svelte';
	import LoadingImage from './LoadingImage.svelte';
	import ProgressRing from './ProgressRing.svelte';
	import SearchField from './SearchField.svelte';
	import SeoHead from './SeoHead.svelte';
	import SiteFooter from './SiteFooter.svelte';
	import { docLogo } from './docLogo.js';
	import { docProgress } from './docProgress.svelte.js';
	import { isBegun, nextUnread, unfinished } from './docReading.js';
	import { loadParts, searchParts, type DocPart } from './docsSearch.js';
	import { groupDocs, sortDocs, type DocMeta, type DocSectionId } from './docsMeta.js';
	import { highlightWords } from './highlight.js';
	import { contentLang, localeState } from './locale.svelte.js';
	import { keepInUrl, openHref } from './navigate.js';
	import { rank, rankWish } from './paletteSearch.js';
	import { m } from './paraglide/messages.js';
	import { recentDocs } from './recentDocs.svelte.js';
	import { recentSearches } from './recentSearches.svelte.js';
	import { revealing } from './reveal.js';
	import { shortcuts } from './shortcuts.svelte.js';
	import { toasts } from './toast.svelte.js';

	let { nav }: { nav: DocMeta[] } = $props();

	type Filter = 'all' | DocSectionId;
	const SECTIONS = {
		start: { title: m.docsSectionStart, text: m.docsSectionStartText, icon: IconCompass },
		tools: { title: m.docsSectionTools, text: m.docsSectionToolsText, icon: IconLayers },
		bots: { title: m.docsSectionBots, text: m.docsSectionBotsText, icon: IconBot },
		developers: {
			title: m.docsSectionDevelopers,
			text: m.docsSectionDevelopersText,
			icon: IconPlug
		},
		help: { title: m.docsSectionHelp, text: m.docsSectionHelpText, icon: IconHelp }
	};

	// Search params are unavailable while prerendering the page to a static file.
	const params = building ? new URLSearchParams() : page.url.searchParams;
	const asked = params.get('section') ?? '';
	let q = $state(params.get('q') ?? '');
	let section = $state<Filter>(asked in SECTIONS ? (asked as DocSectionId) : 'all');
	$effect(() => keepInUrl({ q: [q.trim(), ''], section: [section, 'all'] }));

	const lang = $derived(contentLang(localeState.value));
	const ordered = $derived(sortDocs(nav));
	const bySlug = $derived(new Map(nav.map((doc) => [doc.slug, doc])));

	$effect(() => {
		recentSearches.ensureLoaded();
		recentDocs.ensureLoaded();
		docProgress.ensureLoaded();
	});

	// Reading progress
	const progress = $derived(docProgress.all);
	const read = $derived(nav.filter((doc) => progress[doc.slug]?.done).length);
	const begun = $derived(bySlug.get(unfinished(recentDocs.ids, progress) ?? ''));
	/** The guide to open next: the one that was left half read, or the next unread one. */
	const next = $derived(begun ?? nextUnread(ordered, progress));
	const nextHref = $derived.by(() => {
		if (!next) return '/docs';
		const at = begun && progress[begun.slug]?.at;
		return at ? `${next.href}#${at}` : next.href;
	});
	function startOver() {
		const before = progress;
		docProgress.restore({});
		toasts.show(m.docsProgressResetDone(), {
			tone: 'info',
			action: { label: m.toastUndo(), run: () => docProgress.restore(before) }
		});
	}

	// Search: titles and summaries at once, the text of the guides as soon as it is here
	const needle = $derived(q.trim());
	const found = $derived.by(() => {
		const entries = ordered.map((doc) => ({
			doc,
			title: doc.text[lang].name,
			text: doc.text[lang].summary,
			// The other language's name, so "Karten" also finds "Maps".
			keywords: `${doc.text.de.name} ${doc.text.en.name} ${doc.slug}`
		}));
		if (!needle) return ordered;
		const hits = rank(entries, needle);
		return (hits.length ? hits : rankWish(entries, needle)).map((entry) => entry.doc);
	});
	const shown = $derived(found.filter((doc) => section === 'all' || doc.section === section));
	const groups = $derived(groupDocs(shown));

	let parts = $state.raw<{ lang: string; list: DocPart[] } | null>(null);
	let partsFailed = $state(false);
	$effect(() => {
		if (needle.length < 2 || untrack(() => parts?.lang) === lang) return;
		const wanted = lang;
		loadParts(wanted)
			.then((list) => {
				parts = { lang: wanted, list };
				partsFailed = false;
			})
			.catch(() => (partsFailed = true));
	});
	const inside = $derived(
		needle.length < 2 || parts?.lang !== lang
			? []
			: searchParts(
					parts.list.filter(
						(part) => section === 'all' || bySlug.get(part.slug)?.section === section
					),
					needle
				)
	);

	/** Everything the arrow keys walk through, in the order it is shown. */
	const targets = $derived([
		...(needle ? shown : groups.flatMap((group) => group.docs)).map((doc) => ({
			id: `doc-${doc.slug}`,
			href: doc.href
		})),
		...inside.map((hit, i) => ({ id: `hit-${i}`, href: hit.href }))
	]);
	let picked = $state(-1);
	$effect(() => {
		// A new query or filter starts the selection over.
		void [needle, section];
		picked = -1;
	});
	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			if (!targets.length) return;
			event.preventDefault();
			const step = event.key === 'ArrowDown' ? 1 : -1;
			picked = Math.min(Math.max(picked + step, 0), targets.length - 1);
			document.getElementById(targets[picked].id)?.scrollIntoView({ block: 'nearest' });
		} else if (event.key === 'Enter' && needle) {
			const target = targets[picked] ?? targets[0];
			if (!target) return;
			event.preventDefault();
			recentSearches.add('docs', needle);
			void openHref(target.href);
		}
	}
	/** A search that led somewhere is worth keeping. */
	const keepSearch = () => {
		if (needle) recentSearches.add('docs', needle);
	};
	$effect(() => shortcuts.register([{ keys: ['↑', '↓', '↵'], label: m.docsKeyPick }]));

	const chips = $derived([
		{ id: 'all' as Filter, label: m.toolsFilterAll(), count: found.length },
		...groupDocs(nav).map((group) => ({
			id: group.id as Filter,
			label: SECTIONS[group.id].title(),
			icon: SECTIONS[group.id].icon,
			count: found.filter((doc) => doc.section === group.id).length
		}))
	]);

	const calm = () =>
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const quick = (ms: number) => ({ duration: calm() ? 0 : ms });
</script>

{#snippet marked(value: string)}
	{#each highlightWords(value, needle) as part, i (i)}{#if part.hit}<mark>{part.text}</mark
			>{:else}{part.text}{/if}{/each}
{/snippet}

{#snippet picture(doc: DocMeta, size: string)}
	{const image = $derived(doc.bot?.avatar || docLogo(doc))}
	{#if image}
		<LoadingImage
			src={image}
			alt=""
			width="44"
			height="44"
			class="{size} shrink-0 rounded-full object-cover shadow-sm"
		/>
	{:else}
		<span
			class="{size} grid shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"
		>
			<DocIcon name={doc.icon} />
		</span>
	{/if}
{/snippet}

{#snippet card(doc: DocMeta)}
	{const reading = $derived(progress[doc.slug])}
	<a
		id="doc-{doc.slug}"
		href={doc.href}
		class={['guide', targets[picked]?.id === `doc-${doc.slug}` && 'is-picked']}
		onclick={keepSearch}
	>
		<span class="flex gap-4">
			{@render picture(doc, 'size-11')}
			<span class="min-w-0">
				<strong>{@render marked(doc.text[lang].name)}</strong>
				<span class="summary">{@render marked(doc.text[lang].summary)}</span>
			</span>
		</span>
		<span class="foot">
			<span>{m.docsMinRead({ minutes: doc.minutes[lang] })}</span>
			{#if reading?.done}
				<span class="done"><IconCheck class="size-3.5" aria-hidden="true" />{m.docsRead()}</span>
			{:else if isBegun(reading)}
				<span class="text-[var(--accent)]">{m.docsPercentRead({ percent: reading.far })}</span>
			{/if}
			<IconArrowRight class="go size-4" aria-hidden="true" />
		</span>
		{#if isBegun(reading)}
			<span class="line" style:transform="scaleX({reading.far / 100})" aria-hidden="true"></span>
		{/if}
	</a>
{/snippet}

{#key localeState.value}
	<SeoHead title="{m.navDocs()} · MilitärNews" description={m.docsDescription()} path="/docs" />

	<main
		class="mx-auto w-full max-w-6xl px-4 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-10"
	>
		<div class="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10">
			<header {@attach revealing({ y: 20 })}>
				<p
					class="flex items-center gap-2 text-xs font-bold tracking-widest text-[var(--accent)] uppercase"
				>
					<IconBookOpen class="size-4" aria-hidden="true" />
					{m.navDocs()}
				</p>
				<h1 class="mt-3 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
					{m.docsTitle()}
				</h1>
				<p class="mt-3 text-lg leading-relaxed text-[var(--muted)]">{m.docsLead()}</p>
			</header>

			<section
				class="desk"
				aria-label={m.docsReadProgress()}
				{@attach revealing({ y: 16, delay: 80 })}
			>
				<div class="flex items-center gap-4">
					<ProgressRing class="w-14" value={read / nav.length} text={read} />
					<div class="min-w-0">
						<p class="font-bold text-[var(--strong)]">
							{m.docsReadCount({ done: read, total: nav.length })}
						</p>
						<p class="text-xs text-[var(--muted)]">{m.docsProgressNote()}</p>
					</div>
				</div>
				{#if next}
					<a href={nextHref} class="next">
						{@render picture(next, 'size-9')}
						<span class="min-w-0 flex-1">
							<small>
								{begun ? m.docsContinue() : read ? m.docsNextUnread() : m.docsStartHere()}
							</small>
							<strong>{next.text[lang].name}</strong>
						</span>
						<IconArrowRight class="size-4 shrink-0" aria-hidden="true" />
					</a>
				{:else}
					<p class="mt-4 text-sm font-semibold text-[var(--accent)]">{m.docsAllRead()}</p>
				{/if}
				{#if read || begun}
					<button type="button" class="reset" onclick={startOver}>
						<IconRotate class="size-3.5" aria-hidden="true" />
						{m.docsProgressReset()}
					</button>
				{/if}
			</section>
		</div>

		<div class="mt-8 space-y-4" {@attach revealing({ y: 12, delay: 40 })}>
			<SearchField
				bind:value={q}
				label={m.docsSearch()}
				found={m.cmdPaletteResults({ count: shown.length + inside.length })}
				aria-activedescendant={targets[picked]?.id}
				{onkeydown}
			/>
			{#if recentSearches.list('docs').length && !needle}
				<div class="recent" role="group" aria-label={m.searchRecent()}>
					{#each recentSearches.list('docs') as term (term)}
						<button type="button" class="chip-in" onclick={() => (q = term)}>
							<IconSearch class="size-3" aria-hidden="true" />
							{term}
						</button>
					{/each}
					<button
						type="button"
						class="clear"
						aria-label={m.searchClear()}
						onclick={() => recentSearches.clear('docs')}
					>
						<IconX class="size-3.5" aria-hidden="true" />
					</button>
				</div>
			{/if}
			<FilterChips options={chips} bind:value={section} label={m.toolsFilterLabel()} />
		</div>

		{#if needle}
			<div class="mt-8 grid gap-10">
				{#if shown.length}
					<ul class="cards">
						{#each shown as doc (doc.slug)}
							<li animate:flip={quick(260)} in:fade={quick(180)}>{@render card(doc)}</li>
						{/each}
					</ul>
				{/if}
				{#if inside.length}
					<section aria-labelledby="inside-title">
						<h2 id="inside-title" class="flex items-center gap-2 text-xl font-extrabold">
							<IconText class="size-5 text-[var(--accent)]" aria-hidden="true" />
							{m.docsInside()}
						</h2>
						<ul class="hits">
							{#each inside as hit, i (hit.href)}
								{const doc = $derived(bySlug.get(hit.slug))}
								<li>
									<a
										id="hit-{i}"
										href={hit.href}
										class={[targets[picked]?.id === `hit-${i}` && 'is-picked']}
										onclick={keepSearch}
									>
										<span class="where">
											{#if doc}<DocIcon name={doc.icon} class="size-3.5" />{doc.text[lang]
													.name}{/if}
										</span>
										<strong>{@render marked(hit.title)}</strong>
										<span class="snippet">{@render marked(hit.snippet)}</span>
									</a>
								</li>
							{/each}
						</ul>
					</section>
				{:else if partsFailed}
					<p class="text-sm text-[var(--muted)]" role="status">{m.docsInsideFailed()}</p>
				{/if}
				{#if !shown.length && !inside.length}
					<div class="empty" role="status">
						<p class="text-lg font-bold text-[var(--strong)]">{m.docsNothing({ query: needle })}</p>
						<p class="mt-1 text-[var(--muted)]">{m.docsNothingHint()}</p>
						<button
							type="button"
							onclick={() => {
								q = '';
								section = 'all';
							}}
						>
							{m.docsShowAll()}
						</button>
					</div>
				{/if}
			</div>
		{:else}
			<nav aria-label={m.docsNav()} class="mt-10 space-y-12">
				{#each groups as group (group.id)}
					{const about = $derived(SECTIONS[group.id])}
					<section aria-labelledby="section-{group.id}">
						<div
							class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-[var(--line)] pb-3"
							{@attach revealing({ y: 14 })}
						>
							<h2 id="section-{group.id}" class="text-xl font-extrabold text-[var(--strong)]">
								{about.title()}
							</h2>
							<p class="text-sm text-[var(--muted)]">{about.text()}</p>
						</div>
						<ul class="cards mt-5">
							{#each group.docs as doc, i (doc.slug)}
								<li {@attach revealing({ y: 16, delay: Math.min(i * 45, 180) })}>
									{@render card(doc)}
								</li>
							{/each}
						</ul>
					</section>
				{/each}
			</nav>
		{/if}

		<SiteFooter />
	</main>
{/key}

<style>
	mark {
		border-radius: 0.3em;
		padding: 0 0.12em;
		background: color-mix(in srgb, var(--accent) 24%, transparent);
		color: inherit;
	}

	/* Reading progress */
	.desk {
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.1rem 1.25rem;
	}
	.next {
		display: flex;
		min-height: 3.25rem;
		align-items: center;
		gap: 0.75rem;
		margin-top: 1rem;
		border-radius: 1rem;
		background: var(--accent-soft);
		padding: 0.6rem 0.9rem 0.6rem 0.6rem;
		color: var(--strong);
		transition: box-shadow 150ms ease;
	}
	.next:hover {
		box-shadow: inset 0 0 0 1px var(--accent);
	}
	.next small {
		display: block;
		font-size: 0.75rem;
		color: var(--muted);
	}
	.next strong {
		display: block;
		line-height: 1.25;
	}
	.reset {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		margin-bottom: -0.75rem;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--muted);
	}
	.reset:hover {
		color: var(--accent);
	}

	/* Searches from before */
	.recent {
		display: flex;
		gap: 0.4rem;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.recent button {
		display: inline-flex;
		min-height: 2.25rem;
		flex: none;
		align-items: center;
		gap: 0.3rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 0.75rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--muted);
	}
	.recent button:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.recent .clear {
		border-color: transparent;
		padding-inline: 0.5rem;
	}

	/* Guides */
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr));
		gap: 1rem;
	}
	.guide {
		position: relative;
		display: flex;
		height: 100%;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.9rem;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.15rem 1.25rem 1rem;
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease,
			transform 180ms ease;
	}
	.guide strong {
		display: block;
		color: var(--strong);
	}
	.summary {
		display: block;
		margin-top: 0.2rem;
		font-size: 0.875rem;
		line-height: 1.55;
		color: var(--muted);
	}
	.foot {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--muted);
	}
	.done {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		color: var(--accent);
	}
	.guide :global(.go) {
		margin-left: auto;
		transition:
			transform 180ms ease,
			color 180ms ease;
	}
	.line {
		position: absolute;
		inset: auto 0 0;
		height: 3px;
		background: var(--accent);
		transform-origin: 0 50%;
	}
	.guide:hover,
	.guide:focus-visible {
		border-color: var(--accent);
	}
	.guide:hover :global(.go),
	.guide:focus-visible :global(.go) {
		transform: translateX(3px);
		color: var(--accent);
	}
	.guide:active {
		transform: scale(0.99);
	}
	.is-picked {
		border-color: var(--accent) !important;
		box-shadow: 0 0 0 3px var(--ring);
	}

	/* Matches in the text */
	.hits {
		display: grid;
		gap: 0.6rem;
		margin-top: 1rem;
	}
	.hits a {
		display: block;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.85rem 1.1rem;
		transition: border-color 150ms ease;
	}
	.hits a:hover {
		border-color: var(--accent);
	}
	.where {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--accent);
	}
	.hits strong {
		display: block;
		margin-top: 0.15rem;
		color: var(--strong);
	}
	.snippet {
		display: block;
		margin-top: 0.15rem;
		font-size: 0.875rem;
		line-height: 1.55;
		color: var(--muted);
	}
	.empty {
		border: 1px dashed var(--line);
		border-radius: 1.25rem;
		padding: 2rem 1.5rem;
		text-align: center;
	}
	.empty button {
		min-height: 2.75rem;
		margin-top: 1rem;
		border-radius: 999px;
		background: var(--accent);
		padding-inline: 1.25rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent-ink);
	}
	@media (prefers-reduced-motion: no-preference) {
		.hits li {
			animation: hit-in 220ms ease-out both;
		}
		.hits li:nth-child(2) {
			animation-delay: 30ms;
		}
		.hits li:nth-child(n + 3) {
			animation-delay: 60ms;
		}
	}
	@keyframes hit-in {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.guide,
		.guide :global(.go) {
			transition: none;
		}
	}
</style>
