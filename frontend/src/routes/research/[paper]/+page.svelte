<script lang="ts">
	/** A paper on the web: what it establishes, its figures to read off, and its findings one by
	 *  one, each with the page of the PDF it stands on. */
	import { onMount, tick } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconCheck from '~icons/lucide/check';
	import IconChevronDown from '~icons/lucide/chevron-down';
	import IconCopy from '~icons/lucide/copy';
	import IconDownload from '~icons/lucide/download';
	import IconFileText from '~icons/lucide/file-text';
	import IconLink from '~icons/lucide/link';
	import IconQuote from '~icons/lucide/quote';
	import { browser, building } from '$app/env';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import DocContents from '#lib/DocContents.svelte';
	import DocContentsBar from '#lib/DocContentsBar.svelte';
	import ProgressRing from '#lib/ProgressRing.svelte';
	import SearchField from '#lib/SearchField.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { PAPER_CONTENT } from '#lib/paperContent.js';
	import { paperReferences } from '#lib/paperReferences.js';
	import { m } from '#lib/paraglide/messages.js';
	import { PAPERS } from '#lib/research.js';
	import CitePanel from '#lib/research/CitePanel.svelte';
	import PaperFigures from '#lib/research/PaperFigures.svelte';
	import { citeFinding } from '#lib/research/cite.js';
	import { PAPER_FIGURES } from '#lib/research/figures.js';
	import {
		excerpt,
		findingHref,
		findingId,
		findingsOf,
		marks,
		searchFindings,
		type Finding
	} from '#lib/research/findings.js';
	import { paperProgress } from '#lib/research/paperProgress.svelte.js';
	import { nextUnreadFinding } from '#lib/research/paperReading.js';
	import { citedSections, pdfAt, placesOf } from '#lib/research/places.js';
	import { pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import { copyText, toasts } from '#lib/toast.svelte.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const paper = $derived(data.paper);
	const content = $derived(PAPER_CONTENT[paper.slug]);
	const references = $derived(paperReferences(paper.slug));
	const findings = $derived(findingsOf(paper.slug));
	const figures = $derived(PAPER_FIGURES[paper.slug] ?? []);

	const position = $derived(PAPERS.findIndex((entry) => entry.slug === paper.slug));
	const previous = $derived(PAPERS[position - 1]);
	const next = $derived(PAPERS[position + 1]);

	/** Today's section and page of every finding. */
	const places = $derived.by(() => {
		const sections = citedSections(paper.slug, data.outline);
		return new Map(
			findings.map((finding) => [finding.n, placesOf(finding.source, sections, data.outline)])
		);
	});

	// The search within the paper and the figure on show belong to the address.
	const params = building ? new URLSearchParams() : page.url.searchParams;
	let q = $state(params.get('q') ?? '');
	const query = $derived(q.trim());
	let figure = $state(Number(params.get('figure')));
	const firstFigure = $derived(figures[0]?.n ?? 0);
	$effect(() =>
		keepInUrl({
			q: [query, ''],
			figure: [String(figure || firstFigure), String(firstFigure)]
		})
	);

	/** The findings that are shown, in the order of the paper. */
	const shown = $derived(
		query ? searchFindings(query, findings).toSorted((a, b) => a.n - b.n) : findings
	);
	const parts = $derived(Map.groupBy(shown, (finding) => finding.part));

	/** Links from the search and from outside name a finding behind the "#". */
	const askedFor = () => Number(/^#finding-(\d+)$/.exec(window.location.hash)?.[1] ?? 0);

	const open = new SvelteSet<number>();
	// The browser opens that row on its own while the page loads; without this it would close
	// again for a moment as soon as the page wakes up.
	if (browser && askedFor()) open.add(askedFor());
	/** The finding that was opened last; N and P go on from here. */
	let current = 0;
	function toggle(n: number, isOpen: boolean) {
		if (isOpen) {
			open.add(n);
			current = n;
		} else open.delete(n);
	}

	const total = $derived(findings.length);
	const read = $derived(paperProgress.of(paper.slug));
	const unread = $derived(nextUnreadFinding(read, total));
	const upNext = $derived(findings.find((finding) => finding.n === unread));

	/** Opens a finding and puts it below the header, wherever the reader is. */
	async function goTo(n: number, glide = !matchMedia('(prefers-reduced-motion: reduce)').matches) {
		if (!findings.some((finding) => finding.n === n)) return;
		if (!shown.some((finding) => finding.n === n)) q = '';
		toggle(n, true);
		await tick();
		const row = document.getElementById(findingId(n))?.closest('details');
		row?.scrollIntoView({ behavior: glide ? 'smooth' : 'instant', block: 'start' });
		row?.querySelector('summary')?.focus({ preventScroll: true });
	}

	/** On the first load the browser glides to the "#" on its own. A jump in the middle of that
	 *  would be added to the rest of its way, so this waits until the page has come to rest. */
	async function arrive(n: number) {
		const reader = new AbortController();
		for (const name of ['wheel', 'touchstart', 'pointerdown', 'keydown'])
			window.addEventListener(name, () => reader.abort(), {
				passive: true,
				signal: reader.signal
			});
		if (document.readyState !== 'complete')
			await new Promise((done) => window.addEventListener('load', done, { once: true }));
		await document.fonts.ready;
		for (let y = -1, still = 0; still < 6; y = window.scrollY) {
			await new Promise(requestAnimationFrame);
			still = window.scrollY === y ? still + 1 : 0;
		}
		// Whoever has scrolled or pressed something in the meantime stays where they are.
		if (!reader.signal.aborted) void goTo(n, false);
		reader.abort();
	}
	/** After a reload the page stands where the reader left it. */
	const isFreshLoad = () => {
		const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
		return entry?.type === 'navigate';
	};

	afterNavigate(({ from, to, type }) => {
		const moved = from?.url.pathname !== to?.url.pathname;
		const n = askedFor();
		if (type === 'enter') {
			current = n;
			if (n && isFreshLoad()) void arrive(n);
			return;
		}
		if (moved) {
			open.clear();
			current = 0;
			citing = false;
			whole = false;
			q = to?.url.searchParams.get('q') ?? '';
			figure = Number(to?.url.searchParams.get('figure'));
		}
		// Typing in the search updates the address too; that must not scroll back.
		if (n && (moved || type !== 'goto')) void goTo(n);
	});

	/** A finding counts as read once the end of its text stayed on screen for a moment. */
	const ticksOff = (n: number) => (node: HTMLElement) => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		const { slug } = paper;
		const observer = new IntersectionObserver(
			(entries) => {
				clearTimeout(timer);
				if (entries.at(-1)?.isIntersecting)
					timer = setTimeout(() => paperProgress.add(slug, n), 2500);
			},
			{ threshold: 1 }
		);
		observer.observe(node);
		return () => {
			clearTimeout(timer);
			observer.disconnect();
		};
	};

	function startOver() {
		const before = paperProgress.all;
		paperProgress.clear(paper.slug);
		toasts.show(m.docsProgressResetDone(), {
			tone: 'info',
			action: { label: m.toastUndo(), run: () => paperProgress.restore(before) }
		});
	}

	let citing = $state(false);
	/** Whether the abstract is shown in full; it fills several phone screens. */
	let whole = $state(false);
	const addressOf = (finding: Finding) => window.location.origin + findingHref(finding);

	onMount(() => paperProgress.ensureLoaded());
	$effect(() =>
		shortcuts.register([
			{ keys: ['N'], label: m.researchFindingNext },
			{ keys: ['P'], label: m.researchFindingPrevious }
		])
	);
	function onkeydown(event: KeyboardEvent) {
		const key = pageKey(event);
		if (key !== 'n' && key !== 'p') return;
		const list = shown.map((finding) => finding.n);
		const at = list.indexOf(current);
		const n = key === 'n' ? list[at + 1] : at > 0 ? list[at - 1] : undefined;
		if (n === undefined) return;
		event.preventDefault();
		void goTo(n);
	}

	const toc = $derived([
		...(content
			? [{ id: 'paper-establishes', text: m.researchEstablishes(), depth: 2 as const }]
			: []),
		{ id: 'paper-abstract', text: m.researchAbstract(), depth: 2 as const },
		...(figures.length
			? [{ id: 'paper-figures', text: m.researchFigures(), depth: 2 as const }]
			: []),
		...(content
			? [
					{ id: 'paper-insights', text: m.researchFindings(), depth: 2 as const },
					...content.parts.map((part, i) => ({
						id: `part-${i + 1}`,
						text: part.title,
						depth: 3 as const
					}))
				]
			: []),
		...(references.length
			? [{ id: 'paper-references', text: m.researchReferences(), depth: 2 as const }]
			: [])
	]);

	// Which section is on screen, and how far down the page that is.
	let body = $state<HTMLElement>();
	let active = $state('');
	let way = $state(0);
	$effect(() => {
		const node = body;
		if (!node) return;
		const ids = toc.map((entry) => entry.id);
		let frame = 0;
		const update = () => {
			frame = 0;
			const box = node.getBoundingClientRect();
			const length = box.height - window.innerHeight;
			way = length > 0 ? Math.min(1, Math.max(0, (96 - box.top) / length)) : 0;
			let here = '';
			for (const id of ids) {
				const heading = document.getElementById(id);
				if (heading && heading.getBoundingClientRect().top <= 190) here = id;
			}
			active = here || ids[0];
		};
		const onScroll = () => {
			frame ||= requestAnimationFrame(update);
		};
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', onScroll);
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', onScroll);
		};
	});

	/** The domain of a reference link, as its visible name. */
	const host = (href: string) => {
		try {
			return new URL(href).hostname.replace(/^www\./, '');
		} catch {
			return href;
		}
	};
</script>

<svelte:window {onkeydown} />

{#snippet marked(text: string)}
	{#each marks(text, query) as part, i (i)}{#if part.hit}<mark>{part.text}</mark
			>{:else}{part.text}{/if}{/each}
{/snippet}

{#snippet reading()}
	<div class="flex items-center gap-3">
		<ProgressRing value={read.length / total} text={read.length} class="size-12" />
		<p class="text-sm leading-snug font-semibold text-[var(--strong)]">
			{upNext ? m.researchReadCount({ done: read.length, total }) : m.researchAllRead()}
		</p>
	</div>
{/snippet}

{#snippet row(finding: Finding)}
	{const isRead = $derived(read.includes(finding.n))}
	{const where = $derived(places.get(finding.n) ?? [])}
	<li>
		<details bind:open={() => open.has(finding.n), (value) => toggle(finding.n, value)}>
			<summary>
				<span class={['badge-n', isRead && 'is-read']}>
					{#if isRead}
						<IconCheck class="size-4" aria-hidden="true" />
						<span class="sr-only">{finding.n}, {m.docsRead()}</span>
					{:else}{finding.n}{/if}
				</span>
				<span class="min-w-0 flex-1" lang="en">
					<span class="name">{@render marked(finding.title)}</span>
					{#if query && !open.has(finding.n)}
						<span class="found-at">{@render marked(excerpt(finding, query))}</span>
					{/if}
				</span>
				<IconChevronDown class="chevron size-4 shrink-0" aria-hidden="true" />
			</summary>
			<div id={findingId(finding.n)} class="text">
				<p lang="en">{@render marked(finding.text)}</p>
				<ul class="places" {@attach ticksOff(finding.n)}>
					{#each where as place (place.label)}
						<li>
							<a href={pdfAt(paper.file, place.page)} target="_blank" rel="noopener">
								<IconFileText class="size-4 shrink-0" aria-hidden="true" />
								<span>
									{m.researchPlacePage({
										place: place.title ? `${place.label} ${place.title}` : place.label,
										page: place.page
									})}
								</span>
							</a>
						</li>
					{/each}
				</ul>
				<div class="acts">
					<button
						type="button"
						onclick={() =>
							copyText(
								citeFinding(finding, where, addressOf(finding)),
								m.researchFindingCopied(),
								m.toastCopyFailed()
							)}
					>
						<IconCopy class="size-4" aria-hidden="true" />
						{m.researchFindingCopy()}
					</button>
					<button
						type="button"
						aria-label={m.researchFindingShare()}
						title={m.researchFindingShare()}
						onclick={() =>
							copyText(
								addressOf(finding),
								m.docsSectionLinkCopied({ section: finding.title }),
								m.toastCopyFailed()
							)}
					>
						<IconLink class="size-4" aria-hidden="true" />
					</button>
					{#if finding.n < total}
						<button type="button" class="is-next" onclick={() => goTo(finding.n + 1)}>
							{m.researchFindingNext()}
							<IconArrowRight class="size-4" aria-hidden="true" />
						</button>
					{/if}
				</div>
			</div>
		</details>
	</li>
{/snippet}

<SeoHead
	title="{paper.title} · {m.researchTitle()} · MilitärNews"
	description={paper.summary}
	path="/research/{paper.slug}"
/>

{#key localeState.value}
	{const locale = $derived(localeState.value)}
	<main id="top" class="mx-auto w-full max-w-6xl min-w-0 px-4 pb-16 sm:px-6">
		<header class="max-w-3xl pt-6 pb-2 sm:pt-10">
			<a class="back" href="/research">
				<IconArrowLeft class="size-4" aria-hidden="true" />
				{m.researchTitle()}
			</a>
			<h1
				lang="en"
				class="mt-3 text-3xl font-extrabold tracking-tight text-balance text-[var(--strong)] sm:text-4xl"
			>
				{paper.title}
			</h1>
			<p class="mt-3 leading-relaxed text-pretty text-[var(--ink)]" lang="en">{paper.summary}</p>
			<p class="mt-3 text-sm text-[var(--muted)]">
				<span lang="en">{paper.kind}, {paper.date}</span> · {m.researchPaperMeta({
					pages: paper.pages,
					findings: total
				})}
			</p>
			<div class="acts mt-5">
				<a class="is-main" href={pdfAt(paper.file)} target="_blank" rel="noopener">
					<IconFileText class="size-4" aria-hidden="true" />
					{m.researchOpenPdf()}
				</a>
				<button
					type="button"
					aria-expanded={citing}
					aria-controls="paper-cite"
					onclick={() => (citing = !citing)}
				>
					<IconQuote class="size-4" aria-hidden="true" />
					{m.researchCite()}
				</button>
				<a href="/research/{paper.file}" download>
					<IconDownload class="size-4" aria-hidden="true" />
					{m.researchDownloadPdf()}
				</a>
			</div>
			{#if citing}<CitePanel {paper} id="paper-cite" />{/if}
		</header>

		<div class="columns" bind:this={body}>
			<aside>
				{@render reading()}
				{#if upNext}
					<button type="button" class="go-on" onclick={() => goTo(upNext.n)}>
						<span>{read.length ? m.docsContinue() : m.researchStart()}</span>
						<span lang="en">{upNext.n}. {upNext.title}</span>
					</button>
				{/if}
				<nav class="mt-5" aria-label={m.docsOnThisPage()}>
					<DocContents {toc} {active} />
				</nav>
			</aside>

			<div class="article">
				<div class="contents-bar"><DocContentsBar {toc} {active} progress={way} /></div>

				{#if content}
					<section aria-labelledby="paper-establishes">
						<h2 id="paper-establishes">{m.researchEstablishes()}</h2>
						<ul class="establishes" lang="en">
							{#each content.contributions as line (line)}<li>{line}</li>{/each}
						</ul>
					</section>
				{/if}

				<section aria-labelledby="paper-abstract">
					<h2 id="paper-abstract">{m.researchAbstract()}</h2>
					<p id="abstract-text" class={['abstract', !whole && 'is-short']} lang="en">
						{paper.abstract}
					</p>
					<button
						type="button"
						class="unfold"
						aria-expanded={whole}
						aria-controls="abstract-text"
						onclick={() => (whole = !whole)}
					>
						{whole ? m.showLess() : m.researchAbstractWhole()}
					</button>
					{#if paper.tags.length}
						<ul class="mt-4 flex flex-wrap gap-2" aria-label={m.researchTopics()} lang="en">
							{#each paper.tags as tag (tag)}
								<li>
									{#if searchFindings(tag).length}
										<a
											class="topic"
											href="/research?q={encodeURIComponent(tag)}"
											title={m.researchTagSearch({ tag })}>{tag}</a
										>
									{:else}<span class="topic">{tag}</span>{/if}
								</li>
							{/each}
						</ul>
					{/if}
				</section>

				{#if figures.length}
					<section aria-labelledby="paper-figures">
						<h2 id="paper-figures">{m.researchFigures()}</h2>
						<p class="note">{m.researchFiguresNote()}</p>
						<PaperFigures
							{figures}
							bind:n={() => figure || firstFigure, (n) => (figure = n)}
							{findings}
							outline={data.outline}
							file={paper.file}
							{locale}
							onfinding={goTo}
						/>
					</section>
				{/if}

				{#if content}
					<section aria-labelledby="paper-insights">
						<h2 id="paper-insights">{m.researchFindings()}</h2>
						<p class="note">{m.researchFindingsNote()}</p>

						<div class="reading">{@render reading()}</div>
						<SearchField
							bind:value={q}
							label={m.researchFindingSearch()}
							found={query ? m.researchFound({ count: shown.length }) : undefined}
							class="mt-4"
						/>
						<div class="acts mt-3">
							{#if upNext && read.length}
								<button type="button" onclick={() => goTo(upNext.n)}>
									<IconArrowRight class="size-4" aria-hidden="true" />
									{m.docsContinue()}
								</button>
							{/if}
							<button
								type="button"
								onclick={() => {
									if (open.size) open.clear();
									else for (const { n } of shown) open.add(n);
								}}
							>
								{open.size ? m.researchCloseAll() : m.researchOpenAll()}
							</button>
							{#if read.length}
								<button type="button" onclick={startOver}>{m.docsProgressReset()}</button>
							{/if}
						</div>

						{#if shown.length}
							{#each parts as [part, list] (part)}
								<h3 id="part-{part}" lang="en">{list[0].partTitle}</h3>
								<ol class="findings">
									{#each list as finding (finding.n)}{@render row(finding)}{/each}
								</ol>
							{/each}
						{:else}
							<p class="nothing">
								{m.researchNothing({ query })}
								<a href="/research?q={encodeURIComponent(query)}">{m.researchSearch()}</a>
							</p>
						{/if}
						{#if read.length}<p class="note mt-4">{m.docsProgressNote()}</p>{/if}
					</section>
				{/if}

				{#if references.length}
					<section aria-labelledby="paper-references">
						<h2 id="paper-references">{m.researchReferences()}</h2>
						<p class="note">{m.researchReferencesNote()}</p>
						<ol class="references" lang="en">
							{#each references as reference (reference.text)}
								<li>
									{reference.text}
									{#if reference.href}
										<a href={reference.href} target="_blank" rel="noopener noreferrer"
											>{host(reference.href)}</a
										>
									{/if}
								</li>
							{/each}
						</ol>
						<p class="note mt-4">{m.researchTypesetNote()}</p>
					</section>
				{/if}

				<nav class="others" aria-label={m.researchMorePapers()}>
					{#if previous}
						<a href="/research/{previous.slug}">
							<span
								><IconArrowLeft
									class="size-4"
									aria-hidden="true"
								/>{m.researchPreviousPaper()}</span
							>
							<strong lang="en">{previous.title}</strong>
						</a>
					{/if}
					{#if next}
						<a href="/research/{next.slug}" class="is-next">
							<span
								>{m.researchNextPaper()}<IconArrowRight class="size-4" aria-hidden="true" /></span
							>
							<strong lang="en">{next.title}</strong>
						</a>
					{/if}
				</nav>
			</div>
		</div>

		<SiteFooter />
	</main>
{/key}

<style>
	main {
		/* Headings stop below the site header and, on small screens, the contents bar. */
		--stop: calc(var(--site-header, 4rem) + 4.75rem);
	}
	.back {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--muted);
	}
	.back:hover {
		color: var(--accent);
	}
	.columns aside {
		display: none;
	}
	.article > section {
		margin-top: 3rem;
	}
	.contents-bar {
		display: contents;
	}
	h2 {
		scroll-margin-top: var(--stop);
		font-size: 1.4rem;
		font-weight: 800;
		letter-spacing: -0.015em;
		color: var(--strong);
	}
	h3 {
		scroll-margin-top: var(--stop);
		margin-top: 2rem;
		font-size: 1rem;
		font-weight: 800;
		color: var(--strong);
	}
	.note {
		margin-top: 0.3rem;
		margin-bottom: 1rem;
		font-size: 0.875rem;
		line-height: 1.6;
		color: var(--muted);
	}
	.establishes {
		margin-top: 0.9rem;
		display: grid;
		gap: 0.75rem;
	}
	.establishes li {
		position: relative;
		padding-left: 1.3rem;
		line-height: 1.55;
		color: var(--ink);
	}
	.establishes li::before {
		content: '';
		position: absolute;
		top: 0.6em;
		left: 0.15rem;
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: var(--accent);
	}
	.abstract {
		margin-top: 0.75rem;
		font-size: 0.95rem;
		line-height: 1.7;
		color: var(--ink);
	}
	.abstract.is-short {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 6;
		line-clamp: 6;
	}
	.unfold {
		min-height: 2.75rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.unfold:hover {
		text-decoration: underline;
	}
	.topic {
		position: relative;
		display: inline-flex;
		min-height: 2.25rem;
		align-items: center;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 0.8rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--muted);
	}
	a.topic::after {
		content: '';
		position: absolute;
		inset: -0.25rem 0;
	}
	a.topic:hover {
		border-color: var(--accent);
		color: var(--accent);
	}

	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.acts > * {
		display: inline-flex;
		min-width: 2.75rem;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding-inline: 1.05rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.acts > *:hover {
		border-color: var(--accent);
	}
	.acts > .is-main {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}

	.findings {
		margin-top: 0.6rem;
	}
	.findings > li {
		border-top: 1px solid var(--line);
	}
	.findings > li:last-child {
		border-bottom: 1px solid var(--line);
	}
	details {
		scroll-margin-top: calc(var(--stop) - 0.75rem);
	}
	summary {
		display: flex;
		min-height: 3.25rem;
		align-items: center;
		gap: 0.85rem;
		padding-block: 0.55rem;
		cursor: pointer;
		list-style: none;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	.badge-n {
		display: grid;
		width: 2rem;
		height: 2rem;
		flex: none;
		place-items: center;
		border-radius: 50%;
		background: var(--bg-2);
		font-size: 0.8rem;
		font-weight: 800;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	.badge-n.is-read {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.name {
		display: block;
		font-weight: 700;
		line-height: 1.35;
		color: var(--strong);
	}
	summary:hover .name {
		color: var(--accent);
	}
	.found-at {
		display: block;
		margin-top: 0.2rem;
		font-size: 0.85rem;
		line-height: 1.5;
		color: var(--muted);
	}
	summary :global(.chevron) {
		color: var(--muted);
		transition: transform 200ms ease;
	}
	details[open] summary :global(.chevron) {
		transform: rotate(180deg);
	}
	.text {
		/* A link to a finding stops above its title, not above its text. */
		scroll-margin-top: calc(var(--stop) + 3.5rem);
		padding: 0.1rem 0 1.25rem 2.85rem;
	}
	.text > p {
		line-height: 1.7;
		color: var(--ink);
	}
	.places {
		margin-block: 0.75rem;
	}
	.places a {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.85rem;
		font-weight: 600;
		line-height: 1.35;
		color: var(--accent);
	}
	.places a:hover {
		text-decoration: underline;
	}
	mark {
		border-radius: 0.2rem;
		background: var(--accent-soft);
		color: inherit;
		box-shadow: 0 0 0 2px var(--accent-soft);
	}
	.nothing {
		margin-top: 1.25rem;
		border-radius: 1.25rem;
		background: var(--bg-2);
		padding: 1.25rem 1.4rem;
		line-height: 1.6;
		color: var(--ink);
	}
	.nothing a,
	.references a {
		font-weight: 700;
		color: var(--accent);
	}
	.nothing a:hover,
	.references a:hover {
		text-decoration: underline;
	}

	.references {
		counter-reset: reference;
		font-size: 0.875rem;
		line-height: 1.6;
		color: var(--ink);
	}
	.references li {
		counter-increment: reference;
		position: relative;
		border-top: 1px solid var(--line);
		padding: 0.55rem 0 0.55rem 2.85rem;
		overflow-wrap: anywhere;
	}
	.references li::before {
		content: counter(reference);
		position: absolute;
		left: 0;
		width: 2rem;
		text-align: center;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	.references a {
		margin-left: 0.25rem;
		white-space: nowrap;
	}

	.others {
		display: grid;
		gap: 0.75rem;
		margin-top: 3rem;
	}
	.others a {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1rem 1.2rem;
		transition:
			border-color 180ms ease,
			transform 180ms ease;
	}
	.others a:hover {
		border-color: color-mix(in srgb, var(--accent) 55%, var(--line));
		transform: translateY(-2px);
	}
	.others span {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--muted);
	}
	.others strong {
		font-weight: 800;
		line-height: 1.35;
		color: var(--strong);
	}

	@media (min-width: 40rem) {
		.others {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.others .is-next {
			grid-column: 2;
			align-items: flex-end;
			text-align: right;
		}
		.text .is-next {
			margin-left: auto;
		}
	}
	@media (max-width: 40rem) {
		.text {
			padding-left: 0;
		}
	}
	@media (min-width: 64rem) {
		main {
			--stop: calc(var(--site-header, 4rem) + 1.5rem);
		}
		.columns {
			display: grid;
			grid-template-columns: 15.5rem minmax(0, 46rem);
			align-items: start;
			gap: 3.5rem;
		}
		.columns aside {
			position: sticky;
			top: calc(var(--site-header, 4rem) + 1rem);
			display: block;
			max-height: calc(100dvh - var(--site-header, 4rem) - 2rem);
			margin-top: 3rem;
			overflow-y: auto;
			overscroll-behavior: contain;
			padding-bottom: 1rem;
		}
		.contents-bar,
		.reading {
			display: none;
		}
		.go-on {
			display: block;
			width: 100%;
			margin-top: 0.9rem;
			border-radius: 0.9rem;
			background: var(--accent-soft);
			padding: 0.65rem 0.9rem;
			text-align: left;
			font-size: 0.85rem;
			line-height: 1.4;
			color: var(--strong);
		}
		.go-on span {
			display: block;
		}
		.go-on span:first-child {
			font-weight: 700;
			color: var(--accent);
		}
		.go-on:hover span:last-child {
			text-decoration: underline;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		details[open] .text {
			animation: unfold 180ms ease-out;
		}
	}
	@keyframes unfold {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.others a,
		summary :global(.chevron) {
			transition: none;
		}
		.others a:hover {
			transform: none;
		}
	}
</style>
