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
	import IconText from '~icons/lucide/text-search';
	import DocIcon from './DocIcon.svelte';
	import FilterChips from './FilterChips.svelte';
	import EmptyState from './EmptyState.svelte';
	import LoadingImage from './LoadingImage.svelte';
	import PageHeader from './PageHeader.svelte';
	import PageShell from './PageShell.svelte';
	import ProgressRing from './ProgressRing.svelte';
	import RecentChips from './RecentChips.svelte';
	import SearchField from './SearchField.svelte';
	import SeoHead from './SeoHead.svelte';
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
	{#each highlightWords(value, needle) as part, i (i)}{#if part.hit}<mark
				class="rounded-[0.3em] bg-accent/25 px-[0.12em] text-inherit">{part.text}</mark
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
		<span class="{size} grid shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
			<DocIcon name={doc.icon} />
		</span>
	{/if}
{/snippet}

{#snippet card(doc: DocMeta)}
	{const reading = $derived(progress[doc.slug])}
	<a
		id="doc-{doc.slug}"
		href={doc.href}
		class={[
			'group relative flex h-full flex-col justify-between gap-[0.9rem] overflow-hidden rounded-[1.25rem] border border-line bg-card px-5 pt-[1.15rem] pb-4 transition-[border-color,box-shadow,translate,scale] duration-[180ms] hover:border-accent focus-visible:border-accent active:scale-[0.99] motion-reduce:transition-none',
			targets[picked]?.id === `doc-${doc.slug}` && 'border-accent! shadow-[0_0_0_3px_var(--ring)]'
		]}
		onclick={keepSearch}
	>
		<span class="flex gap-4">
			{@render picture(doc, 'size-11')}
			<span class="min-w-0">
				<strong class="block text-strong">{@render marked(doc.text[lang].name)}</strong>
				<span class="mt-[0.2rem] block text-sm leading-[1.55] text-muted"
					>{@render marked(doc.text[lang].summary)}</span
				>
			</span>
		</span>
		<span class="flex items-center gap-3 text-xs font-semibold text-muted">
			<span>{m.docsMinRead({ minutes: doc.minutes[lang] })}</span>
			{#if reading?.done}
				<span class="inline-flex items-center gap-1 text-accent"
					><IconCheck class="size-3.5" aria-hidden="true" />{m.docsRead()}</span
				>
			{:else if isBegun(reading)}
				<span class="text-accent">{m.docsPercentRead({ percent: reading.far })}</span>
			{/if}
			<IconArrowRight
				class="ml-auto size-4 transition-[translate,color] duration-[180ms] group-hover:translate-x-[3px] group-hover:text-accent group-focus-visible:translate-x-[3px] group-focus-visible:text-accent motion-reduce:transition-none"
				aria-hidden="true"
			/>
		</span>
		{#if isBegun(reading)}
			<span
				class="absolute right-0 bottom-0 left-0 h-[3px] origin-left bg-accent"
				style:transform="scaleX({reading.far / 100})"
				aria-hidden="true"
			></span>
		{/if}
	</a>
{/snippet}

{#key localeState.value}
	<SeoHead title="{m.navDocs()} · MilitärNews" description={m.docsDescription()} path="/docs" />

	<PageShell>
		<div class="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10">
			<PageHeader
				eyebrow={m.navDocs()}
				title={m.docsTitle()}
				lead={m.docsLead()}
				icon={IconBookOpen}
			/>

			<section
				class="rounded-[1.25rem] border border-line bg-card px-5 py-[1.1rem]"
				aria-label={m.docsReadProgress()}
				{@attach revealing({ y: 16, delay: 80 })}
			>
				<div class="flex items-center gap-4">
					<ProgressRing class="w-14" value={read / nav.length} text={read} />
					<div class="min-w-0">
						<p class="font-bold text-strong">
							{m.docsReadCount({ done: read, total: nav.length })}
						</p>
						<p class="text-xs text-muted">{m.docsProgressNote()}</p>
					</div>
				</div>
				{#if next}
					<a
						href={nextHref}
						class="mt-4 flex min-h-[3.25rem] items-center gap-3 rounded-2xl bg-accent-soft py-[0.6rem] pr-[0.9rem] pl-[0.6rem] text-strong shadow-none transition-shadow duration-150 hover:shadow-[inset_0_0_0_1px_var(--accent)]"
					>
						{@render picture(next, 'size-9')}
						<span class="min-w-0 flex-1">
							<small class="block text-xs text-muted">
								{begun ? m.docsContinue() : read ? m.docsNextUnread() : m.docsStartHere()}
							</small>
							<strong class="block leading-tight">{next.text[lang].name}</strong>
						</span>
						<IconArrowRight class="size-4 shrink-0" aria-hidden="true" />
					</a>
				{:else}
					<p class="mt-4 text-sm font-semibold text-accent">{m.docsAllRead()}</p>
				{/if}
				{#if read || begun}
					<button
						type="button"
						class="inline-flex min-h-11 items-center gap-[0.4rem] -mb-3 text-xs font-semibold text-muted hover:text-accent"
						onclick={startOver}
					>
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
				{onkeydown}
			/>
			{#if recentSearches.list('docs').length && !needle}
				<RecentChips
					searches={recentSearches.list('docs')}
					searchLabel={m.searchRecent()}
					searchClearLabel={m.searchClear()}
					onsearch={(term) => (q = term)}
					onclearsearches={() => recentSearches.clear('docs')}
				/>
			{/if}
			<FilterChips options={chips} bind:value={section} label={m.toolsFilterLabel()} />
		</div>

		{#if needle}
			<div class="mt-8 grid gap-10">
				{#if shown.length}
					<ul class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-4">
						{#each shown as doc (doc.slug)}
							<li animate:flip={quick(260)} in:fade={quick(180)}>{@render card(doc)}</li>
						{/each}
					</ul>
				{/if}
				{#if inside.length}
					<section aria-labelledby="inside-title">
						<h2 id="inside-title" class="flex items-center gap-2 text-xl font-extrabold">
							<IconText class="size-5 text-accent" aria-hidden="true" />
							{m.docsInside()}
						</h2>
						<ul class="mt-4 grid gap-[0.6rem]">
							{#each inside as hit, i (hit.href)}
								{const doc = $derived(bySlug.get(hit.slug))}
								<li
									class="motion-safe:animate-[hit-in_220ms_ease-out_both] [&:nth-child(2)]:[animation-delay:30ms] [&:nth-child(n+3)]:[animation-delay:60ms]"
								>
									<a
										id="hit-{i}"
										href={hit.href}
										class={[
											'block rounded-2xl border border-line bg-card px-[1.1rem] py-[0.85rem] transition-colors duration-150 hover:border-accent',
											targets[picked]?.id === `hit-${i}` &&
												'border-accent! shadow-[0_0_0_3px_var(--ring)]'
										]}
										onclick={keepSearch}
									>
										<span class="flex items-center gap-[0.35rem] text-xs font-semibold text-accent">
											{#if doc}<DocIcon name={doc.icon} class="size-3.5" />{doc.text[lang]
													.name}{/if}
										</span>
										<strong class="mt-[0.15rem] block text-strong"
											>{@render marked(hit.title)}</strong
										>
										<span class="mt-[0.15rem] block text-sm leading-[1.55] text-muted"
											>{@render marked(hit.snippet)}</span
										>
									</a>
								</li>
							{/each}
						</ul>
					</section>
				{:else if partsFailed}
					<p class="text-sm text-muted" role="status">{m.docsInsideFailed()}</p>
				{/if}
				{#if !shown.length && !inside.length}
					<EmptyState title={m.docsNothing({ query: needle })} text={m.docsNothingHint()}>
						<button
							type="button"
							class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5"
							onclick={() => {
								q = '';
								section = 'all';
							}}
						>
							{m.docsShowAll()}
						</button>
					</EmptyState>
				{/if}
			</div>
		{:else}
			<nav aria-label={m.docsNav()} class="mt-10 space-y-12">
				{#each groups as group (group.id)}
					{const about = $derived(SECTIONS[group.id])}
					<section aria-labelledby="section-{group.id}">
						<div
							class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-3"
							{@attach revealing({ y: 14 })}
						>
							<h2 id="section-{group.id}" class="text-xl font-extrabold text-strong">
								{about.title()}
							</h2>
							<p class="text-sm text-muted">{about.text()}</p>
						</div>
						<ul class="mt-5 grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-4">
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
	</PageShell>
{/key}

<style>
	@keyframes -global-hit-in {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
</style>
