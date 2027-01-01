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
	import EmptyState from '#lib/EmptyState.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import PageShell from '#lib/PageShell.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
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
	{#each marks(text, query) as part, i (i)}{#if part.hit}<mark
				class="rounded-[0.3em] bg-accent/25 px-[0.12em] text-inherit">{part.text}</mark
			>{:else}{part.text}{/if}{/each}
{/snippet}

{#snippet reading()}
	<div class="flex items-center gap-3">
		<ProgressRing value={read.length / total} text={read.length} class="size-12" />
		<p class="text-sm leading-snug font-semibold text-strong">
			{upNext ? m.researchReadCount({ done: read.length, total }) : m.researchAllRead()}
		</p>
	</div>
{/snippet}

{#snippet row(finding: Finding)}
	{const isRead = $derived(read.includes(finding.n))}
	{const where = $derived(places.get(finding.n) ?? [])}
	<li>
		<details
			class="group scroll-mt-[calc(var(--stop)_-_0.75rem)]"
			bind:open={() => open.has(finding.n), (value) => toggle(finding.n, value)}
		>
			<summary
				class="group/summary flex min-h-[3.25rem] cursor-pointer list-none items-center gap-[0.85rem] py-[0.55rem] [&::-webkit-details-marker]:hidden"
			>
				<span
					class={[
						'grid size-8 flex-none place-items-center rounded-full text-[0.8rem] font-extrabold tabular-nums',
						isRead ? 'bg-accent-soft text-accent' : 'bg-page-2 text-muted'
					]}
				>
					{#if isRead}
						<IconCheck class="size-4" aria-hidden="true" />
						<span class="sr-only">{finding.n}, {m.docsRead()}</span>
					{:else}{finding.n}{/if}
				</span>
				<span class="min-w-0 flex-1" lang="en">
					<span class="block font-bold leading-[1.35] text-strong group-hover/summary:text-accent"
						>{@render marked(finding.title)}</span
					>
					{#if query && !open.has(finding.n)}
						<span class="mt-[0.2rem] block text-[0.85rem] leading-[1.5] text-muted"
							>{@render marked(excerpt(finding, query))}</span
						>
					{/if}
				</span>
				<IconChevronDown
					class="size-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
					aria-hidden="true"
				/>
			</summary>
			<div
				id={findingId(finding.n)}
				class="scroll-mt-[calc(var(--stop)_+_3.5rem)] pt-[0.1rem] pb-5 pl-[2.85rem] motion-safe:group-open:animate-[unfold_180ms_ease-out] max-[40rem]:pl-0"
			>
				<p lang="en" class="leading-[1.7] text-ink">{@render marked(finding.text)}</p>
				<ul class="my-3" {@attach ticksOff(finding.n)}>
					{#each where as place (place.label)}
						<li>
							<a
								href={pdfAt(paper.file, place.page)}
								target="_blank"
								rel="noopener"
								class="inline-flex min-h-11 items-center gap-2 text-[0.85rem] leading-[1.35] font-semibold text-accent hover:underline"
							>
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
				<div class="flex flex-wrap gap-2">
					<button
						type="button"
						class="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-line bg-card px-[1.05rem] text-sm font-bold text-strong transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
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
						class="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-line bg-card px-[1.05rem] text-sm font-bold text-strong transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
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
						<button
							type="button"
							class="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-line bg-card px-[1.05rem] text-sm font-bold text-strong transition-colors duration-150 hover:border-accent sm:ml-auto motion-reduce:transition-none"
							onclick={() => goTo(finding.n + 1)}
						>
							{m.researchFindingNext()}
							<IconArrowRight class="size-4" aria-hidden="true" />
						</button>
					{/if}
				</div>
			</div>
		</details>
	</li>
{/snippet}

{#key localeState.value}
	{const locale = $derived(localeState.value)}
	<SeoHead
		title="{paper.title} · {m.researchTitle()} · MilitärNews"
		description={paper.summary}
		path="/research/{paper.slug}"
	/>

	<PageShell
		id="top"
		class="[--stop:calc(var(--site-header)_+_4.75rem)] lg:[--stop:calc(var(--site-header)_+_1.5rem)]"
	>
		<PageHeader
			title={paper.title}
			lead={paper.summary}
			titleLang="en"
			leadLang="en"
			back={{ href: '/research', label: m.researchTitle() }}
		>
			<p class="mt-3 text-sm text-muted">
				<span lang="en">{paper.kind}, {paper.date}</span> · {m.researchPaperMeta({
					pages: paper.pages,
					findings: total
				})}
			</p>
			<div class="mt-5 flex flex-wrap gap-2">
				<a
					class="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-accent bg-accent px-[1.05rem] text-sm font-bold text-accent-ink transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
					href={pdfAt(paper.file)}
					target="_blank"
					rel="noopener"
				>
					<IconFileText class="size-4" aria-hidden="true" />
					{m.researchOpenPdf()}
				</a>
				<button
					type="button"
					class="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-line bg-card px-[1.05rem] text-sm font-bold text-strong transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
					aria-expanded={citing}
					aria-controls="paper-cite"
					onclick={() => (citing = !citing)}
				>
					<IconQuote class="size-4" aria-hidden="true" />
					{m.researchCite()}
				</button>
				<a
					class="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-line bg-card px-[1.05rem] text-sm font-bold text-strong transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
					href="/research/{paper.file}"
					download
				>
					<IconDownload class="size-4" aria-hidden="true" />
					{m.researchDownloadPdf()}
				</a>
			</div>
			{#if citing}<CitePanel {paper} id="paper-cite" />{/if}
		</PageHeader>

		<div
			class="lg:grid lg:grid-cols-[15.5rem_minmax(0,46rem)] lg:items-start lg:gap-14"
			bind:this={body}
		>
			<aside
				class="hidden lg:sticky lg:top-[calc(var(--site-header)_+_1rem)] lg:mt-12 lg:block lg:max-h-[calc(100dvh_-_var(--site-header)_-_2rem)] lg:overflow-y-auto lg:overscroll-contain lg:pb-4"
			>
				{@render reading()}
				{#if upNext}
					<button
						type="button"
						class="group mt-[0.9rem] block w-full rounded-[0.9rem] bg-accent-soft px-[0.9rem] py-[0.65rem] text-left text-[0.85rem] leading-[1.4] text-strong"
						onclick={() => goTo(upNext.n)}
					>
						<span class="block font-bold text-accent"
							>{read.length ? m.docsContinue() : m.researchStart()}</span
						>
						<span class="block group-hover:underline" lang="en">{upNext.n}. {upNext.title}</span>
					</button>
				{/if}
				<nav class="mt-5" aria-label={m.docsOnThisPage()}>
					<DocContents {toc} {active} />
				</nav>
			</aside>

			<div class="[&>section]:mt-12">
				<div class="contents lg:hidden"><DocContentsBar {toc} {active} progress={way} /></div>

				{#if content}
					<section aria-labelledby="paper-establishes">
						<h2
							id="paper-establishes"
							class="scroll-mt-[var(--stop)] text-[1.4rem] font-extrabold tracking-[-0.015em] text-strong"
						>
							{m.researchEstablishes()}
						</h2>
						<ul class="mt-[0.9rem] grid gap-3" lang="en">
							{#each content.contributions as line (line)}<li
									class="relative pl-[1.3rem] leading-[1.55] text-ink before:absolute before:top-[0.6em] before:left-[0.15rem] before:size-[0.4rem] before:rounded-full before:bg-accent before:content-['']"
								>
									{line}
								</li>{/each}
						</ul>
					</section>
				{/if}

				<section aria-labelledby="paper-abstract">
					<h2
						id="paper-abstract"
						class="scroll-mt-[var(--stop)] text-[1.4rem] font-extrabold tracking-[-0.015em] text-strong"
					>
						{m.researchAbstract()}
					</h2>
					<p
						id="abstract-text"
						class={['mt-3 text-[0.95rem] leading-[1.7] text-ink', !whole && 'line-clamp-6']}
						lang="en"
					>
						{paper.abstract}
					</p>
					<button
						type="button"
						class="min-h-11 text-sm font-bold text-accent hover:underline"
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
											class="relative inline-flex min-h-9 items-center rounded-full border border-line px-[0.8rem] text-[0.8rem] font-semibold text-muted after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] hover:border-accent hover:text-accent"
											href="/research?q={encodeURIComponent(tag)}"
											title={m.researchTagSearch({ tag })}>{tag}</a
										>
									{:else}<span
											class="relative inline-flex min-h-9 items-center rounded-full border border-line px-[0.8rem] text-[0.8rem] font-semibold text-muted"
											>{tag}</span
										>{/if}
								</li>
							{/each}
						</ul>
					{/if}
				</section>

				{#if figures.length}
					<section aria-labelledby="paper-figures">
						<h2
							id="paper-figures"
							class="scroll-mt-[var(--stop)] text-[1.4rem] font-extrabold tracking-[-0.015em] text-strong"
						>
							{m.researchFigures()}
						</h2>
						<p class="mt-[0.3rem] mb-4 text-sm leading-[1.6] text-muted">
							{m.researchFiguresNote()}
						</p>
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
						<h2
							id="paper-insights"
							class="scroll-mt-[var(--stop)] text-[1.4rem] font-extrabold tracking-[-0.015em] text-strong"
						>
							{m.researchFindings()}
						</h2>
						<p class="mt-[0.3rem] mb-4 text-sm leading-[1.6] text-muted">
							{m.researchFindingsNote()}
						</p>

						<div class="lg:hidden">{@render reading()}</div>
						<SearchField
							bind:value={q}
							label={m.researchFindingSearch()}
							found={query ? m.researchFound({ count: shown.length }) : undefined}
							class="mt-4"
						/>
						<div class="mt-3 flex flex-wrap gap-2">
							{#if upNext && read.length}
								<button
									type="button"
									class="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-line bg-card px-[1.05rem] text-sm font-bold text-strong transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
									onclick={() => goTo(upNext.n)}
								>
									<IconArrowRight class="size-4" aria-hidden="true" />
									{m.docsContinue()}
								</button>
							{/if}
							<button
								type="button"
								class="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-line bg-card px-[1.05rem] text-sm font-bold text-strong transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
								onclick={() => {
									if (open.size) open.clear();
									else for (const { n } of shown) open.add(n);
								}}
							>
								{open.size ? m.researchCloseAll() : m.researchOpenAll()}
							</button>
							{#if read.length}
								<button
									type="button"
									class="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-line bg-card px-[1.05rem] text-sm font-bold text-strong transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
									onclick={startOver}>{m.docsProgressReset()}</button
								>
							{/if}
						</div>

						{#if shown.length}
							{#each parts as [part, list] (part)}
								<h3
									id="part-{part}"
									class="mt-8 scroll-mt-[var(--stop)] text-base font-extrabold text-strong"
									lang="en"
								>
									{list[0].partTitle}
								</h3>
								<ol
									class="mt-[0.6rem] [&>li]:border-t [&>li]:border-line [&>li:last-child]:border-b"
								>
									{#each list as finding (finding.n)}{@render row(finding)}{/each}
								</ol>
							{/each}
						{:else}
							<EmptyState title={m.researchNothing({ query })}>
								<a href="/research?q={encodeURIComponent(query)}">{m.researchSearch()}</a>
							</EmptyState>
						{/if}
						{#if read.length}<p class="mt-[0.3rem] mb-4 text-sm leading-[1.6] text-muted">
								{m.docsProgressNote()}
							</p>{/if}
					</section>
				{/if}

				{#if references.length}
					<section aria-labelledby="paper-references">
						<h2
							id="paper-references"
							class="scroll-mt-[var(--stop)] text-[1.4rem] font-extrabold tracking-[-0.015em] text-strong"
						>
							{m.researchReferences()}
						</h2>
						<p class="mt-[0.3rem] mb-4 text-sm leading-[1.6] text-muted">
							{m.researchReferencesNote()}
						</p>
						<ol
							class="list-none text-sm leading-[1.6] text-ink [counter-reset:reference] [&>li]:relative [&>li]:[counter-increment:reference] [&>li]:border-t [&>li]:border-line [&>li]:py-[0.55rem] [&>li]:pr-0 [&>li]:pl-[2.85rem] [&>li]:[overflow-wrap:anywhere] [&>li]:before:absolute [&>li]:before:left-0 [&>li]:before:w-8 [&>li]:before:text-center [&>li]:before:text-muted [&>li]:before:tabular-nums [&>li]:before:content-[counter(reference)]"
							lang="en"
						>
							{#each references as reference (reference.text)}
								<li>
									{reference.text}
									{#if reference.href}
										<a
											class="ml-1 font-bold whitespace-nowrap text-accent hover:underline"
											href={reference.href}
											target="_blank"
											rel="noopener noreferrer">{host(reference.href)}</a
										>
									{/if}
								</li>
							{/each}
						</ol>
						<p class="mt-[0.3rem] mb-4 text-sm leading-[1.6] text-muted">
							{m.researchTypesetNote()}
						</p>
					</section>
				{/if}

				<nav class="mt-12 grid gap-3 sm:grid-cols-2" aria-label={m.researchMorePapers()}>
					{#if previous}
						<a
							class="group flex flex-col gap-[0.3rem] rounded-[1.25rem] border border-line bg-card px-[1.2rem] py-4 transition-[border-color,translate] duration-[180ms] hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent)_55%,var(--line))] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
							href="/research/{previous.slug}"
						>
							<span
								class="inline-flex items-center gap-[0.4rem] text-[0.8rem] font-semibold text-muted"
								><IconArrowLeft
									class="size-4"
									aria-hidden="true"
								/>{m.researchPreviousPaper()}</span
							>
							<strong lang="en" class="font-extrabold leading-[1.35] text-strong"
								>{previous.title}</strong
							>
						</a>
					{/if}
					{#if next}
						<a
							class="group flex flex-col gap-[0.3rem] rounded-[1.25rem] border border-line bg-card px-[1.2rem] py-4 transition-[border-color,translate] duration-[180ms] hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent)_55%,var(--line))] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:col-start-2 sm:items-end sm:text-right"
							href="/research/{next.slug}"
						>
							<span
								class="inline-flex items-center gap-[0.4rem] text-[0.8rem] font-semibold text-muted"
								>{m.researchNextPaper()}<IconArrowRight class="size-4" aria-hidden="true" /></span
							>
							<strong lang="en" class="font-extrabold leading-[1.35] text-strong"
								>{next.title}</strong
							>
						</a>
					{/if}
				</nav>
			</div>
		</div>
	</PageShell>
{/key}

<style>
	@keyframes -global-unfold {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
</style>
