<script lang="ts">
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconArrowUp from '~icons/lucide/arrow-up';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconDownload from '~icons/lucide/download';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { PAPER_CONTENT } from '#lib/paperContent.js';
	import { paperReferences } from '#lib/paperReferences.js';
	import { PAPERS } from '#lib/research.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const paper = $derived(data.paper);
	const content = $derived(PAPER_CONTENT[paper.slug]);
	const references = $derived(paperReferences(paper.slug));

	const position = $derived(PAPERS.findIndex((entry) => entry.slug === paper.slug));
	const previous = $derived(position > 0 ? PAPERS[position - 1] : null);
	const next = $derived(
		position >= 0 && position < PAPERS.length - 1 ? PAPERS[position + 1] : null
	);

	/** The parts with continuously numbered insights. */
	const parts = $derived.by(() => {
		let n = 0;
		return (content?.parts ?? []).map((part, index) => ({
			anchor: `part-${index + 1}`,
			title: part.title,
			insights: part.insights.map((insight) => ({ ...insight, n: ++n }))
		}));
	});
	const insightCount = $derived(parts.reduce((sum, part) => sum + part.insights.length, 0));

	/** The domain of a reference link, for a short visible label. */
	const host = (href: string) => {
		try {
			return new URL(href).hostname.replace(/^www\./, '');
		} catch {
			return href;
		}
	};

	const toc = $derived([
		{ anchor: 'paper-abstract', label: m.researchAbstract() },
		...(content ? [{ anchor: 'paper-establishes', label: m.researchEstablishes() }] : []),
		...(content ? [{ anchor: 'paper-insights', label: m.researchInsights() }] : []),
		...(references.length ? [{ anchor: 'paper-references', label: m.researchReferences() }] : [])
	]);
	const meta = $derived([
		{ label: m.researchType(), value: paper.kind },
		{ label: m.researchPublished(), value: paper.date },
		{ label: m.researchLength(), value: m.researchPages({ pages: paper.pages }) },
		{ label: m.researchFile(), value: paper.file }
	]);
</script>

{#snippet tocList(compact: boolean)}
	<ul class="space-y-0.5">
		{#each toc as entry (entry.anchor)}
			<li>
				<a
					href="#{entry.anchor}"
					class="paper-toc-link font-semibold text-[var(--ink)] hover:text-[var(--accent)]"
					>{entry.label}</a
				>
			</li>
		{/each}
		{#if parts.length}
			<li class="pt-2">
				<p class="text-[0.65rem] font-extrabold tracking-[0.14em] text-[var(--muted)] uppercase">
					{m.researchInsights()}
				</p>
			</li>
			{#each parts as part (part.anchor)}
				<li>
					<a
						href="#{part.anchor}"
						class="paper-toc-link text-[var(--muted)] hover:text-[var(--strong)]">{part.title}</a
					>
				</li>
			{/each}
		{/if}
		{#if references.length}
			<li>
				<a
					href="#paper-references"
					class="paper-toc-link font-semibold text-[var(--ink)] hover:text-[var(--accent)]"
					>{m.researchReferences()} ({references.length})</a
				>
			</li>
		{/if}
	</ul>
	{#if !compact}
		<dl class="mt-6 space-y-2 border-t border-[var(--line)] pt-4 text-xs">
			{#each meta as row (row.label)}
				<div class="flex justify-between gap-3">
					<dt class="text-[var(--muted)]">{row.label}</dt>
					<dd class="text-right font-semibold text-[var(--strong)]">{row.value}</dd>
				</div>
			{/each}
		</dl>
	{/if}
{/snippet}

<SeoHead
	title="{paper.title} · {m.researchTitle()} · MilitärNews"
	description={paper.summary}
	path="/research/{paper.slug}"
/>

<main id="top" class="mx-auto w-full max-w-6xl min-w-0 px-4 pt-10 pb-16 sm:px-6">
	<a
		href="/research"
		class="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--muted)] transition hover:text-[var(--strong)]"
	>
		<IconArrowLeft class="size-4" aria-hidden="true" />
		{m.researchTitle()}
	</a>

	<header class="mt-5 max-w-3xl">
		<p class="text-xs font-semibold tracking-wide text-[var(--muted)]">
			{paper.kind} · {paper.date} · {paper.pages} pp. · PDF
		</p>
		<h1 class="editorial-title mt-2 text-3xl font-extrabold text-[var(--strong)] sm:text-4xl">
			{paper.title}
		</h1>
		<p class="mt-3 text-lg leading-relaxed text-[var(--muted)]">{paper.summary}</p>
		{#if paper.tags.length}
			<ul class="mt-4 flex flex-wrap gap-1.5">
				{#each paper.tags as tag (tag)}
					<li
						class="rounded-full border border-[var(--line)] bg-[var(--bg-2)] px-2.5 py-0.5 text-xs font-semibold text-[var(--muted)]"
					>
						{tag}
					</li>
				{/each}
			</ul>
		{/if}
		<div class="mt-5 flex flex-wrap items-center gap-3">
			<a class="btn btn-primary gap-2" href="/research/{paper.file}" download>
				<IconDownload class="size-4" aria-hidden="true" />
				{m.researchDownloadPdf()}
			</a>
			<span class="text-xs text-[var(--muted)]">
				{m.researchTypesetNote()}
			</span>
		</div>
	</header>

	<div class="mt-8 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-12">
		<details class="rounded-xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 lg:hidden">
			<summary
				class="cursor-pointer text-xs font-extrabold tracking-[0.14em] text-[var(--strong)] uppercase"
			>
				{m.researchOnThisPage()}
			</summary>
			<nav class="mt-3" aria-label={m.researchOnThisPage()}>
				{@render tocList(true)}
			</nav>
		</details>

		<aside class="hidden lg:block lg:sticky lg:top-24">
			<nav aria-label={m.researchOnThisPage()}>
				<p
					class="mb-3 text-[0.65rem] font-extrabold tracking-[0.14em] text-[var(--muted)] uppercase"
				>
					{m.researchOnThisPage()}
				</p>
				{@render tocList(false)}
			</nav>
		</aside>

		<div class="mt-8 min-w-0 max-w-3xl lg:mt-0">
			<section aria-labelledby="paper-abstract">
				<h2 class="paper-heading" id="paper-abstract">{m.researchAbstract()}</h2>
				<p class="paper-abstract mt-3 text-[0.95rem] leading-relaxed text-[var(--muted)]">
					{paper.abstract}
				</p>
			</section>

			{#if content}
				<section class="mt-10" aria-labelledby="paper-establishes">
					<h2 class="paper-heading" id="paper-establishes">{m.researchEstablishes()}</h2>
					<ul class="mt-3 space-y-2">
						{#each content.contributions as line (line)}
							<li class="flex gap-2.5 text-sm leading-relaxed text-[var(--muted)]">
								<span
									class="mt-[0.45em] size-1.5 shrink-0 rounded-full bg-[var(--accent)]"
									aria-hidden="true"
								></span>
								<span>{line}</span>
							</li>
						{/each}
					</ul>
				</section>

				<section class="mt-10" aria-labelledby="paper-insights">
					<h2 class="paper-heading" id="paper-insights">
						{m.researchInsights()}
						<span class="font-mono">({insightCount})</span>
					</h2>
					<p class="mt-2 text-sm leading-relaxed text-[var(--muted)]">{m.researchInsightsNote()}</p>
					{#each parts as part (part.title)}
						<h3
							id={part.anchor}
							class="mt-7 scroll-mt-20 border-b border-[var(--line)] pb-1.5 text-sm font-extrabold tracking-[0.1em] text-[var(--strong)] uppercase"
						>
							{part.title}
						</h3>
						<ol class="mt-3 list-none space-y-5 p-0">
							{#each part.insights as insight (insight.title)}
								<li>
									<h4 class="flex items-baseline gap-2.5 text-base font-bold text-[var(--strong)]">
										<span class="text-xs font-extrabold tabular-nums text-[var(--accent)]"
											>{String(insight.n).padStart(2, '0')}</span
										>
										<span>{insight.title}</span>
									</h4>
									<p class="mt-2 text-sm leading-relaxed text-[var(--muted)]">{insight.text}</p>
									<p class="mt-2 text-xs font-semibold text-[var(--muted)]">
										<span class="uppercase tracking-wide">{m.researchInsightSource()}</span>
										<span class="font-mono font-normal">{insight.source}</span>
									</p>
								</li>
							{/each}
						</ol>
					{/each}
				</section>
			{/if}

			{#if references.length}
				<section class="mt-10" aria-labelledby="paper-references">
					<h2 class="paper-heading" id="paper-references">
						{m.researchReferences()}
						<span class="font-mono">({references.length})</span>
					</h2>
					<p class="mt-2 text-sm leading-relaxed text-[var(--muted)]">
						{m.researchReferencesNote()}
					</p>
					<ol class="mt-4 list-none space-y-2 p-0">
						{#each references as reference, index (reference.text)}
							<li
								class="flex gap-3 border-b border-[var(--line)] pb-2 text-sm leading-relaxed text-[var(--muted)]"
							>
								<span
									class="w-6 shrink-0 text-right font-mono text-xs tabular-nums text-[var(--muted)]"
									aria-hidden="true">{index + 1}</span
								>
								<span class="min-w-0">
									{reference.text}
									{#if reference.href}
										<a
											href={reference.href}
											target="_blank"
											rel="noopener noreferrer"
											class="ml-1 whitespace-nowrap font-semibold text-[var(--accent)] underline underline-offset-2"
											>{host(reference.href)} ↗</a
										>
									{/if}
								</span>
							</li>
						{/each}
					</ol>
				</section>
			{/if}

			<div class="mt-8 flex justify-end">
				<a
					href="#top"
					class="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--strong)]"
				>
					<IconArrowUp class="size-3.5" aria-hidden="true" />
					{m.researchBackToTop()}
				</a>
			</div>
		</div>
	</div>

	<nav class="mt-12 border-t border-[var(--line)] pt-6" aria-label={m.researchMorePapers()}>
		<div class="grid gap-3 sm:grid-cols-2">
			{#if previous}
				<a href="/research/{previous.slug}" class="paper-step group items-start text-left">
					<span class="paper-step-label">
						<IconArrowLeft class="size-3.5" aria-hidden="true" />
						{m.researchPreviousPaper()}
					</span>
					<span class="paper-step-title">{previous.title}</span>
				</a>
			{/if}
			{#if next}
				<a
					href="/research/{next.slug}"
					class="paper-step group items-end text-right sm:col-start-2"
				>
					<span class="paper-step-label">
						{m.researchNextPaper()}
						<IconChevronRight class="size-3.5" aria-hidden="true" />
					</span>
					<span class="paper-step-title">{next.title}</span>
				</a>
			{/if}
		</div>
	</nav>

	<SiteFooter />
</main>

<style>
	.paper-heading {
		scroll-margin-top: 5rem;
		font-size: 0.8rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.paper-toc-link {
		display: inline-block;
		padding-block: 0.25rem;
		font-size: 0.8rem;
		line-height: 1.3;
		text-decoration: underline;
		text-decoration-color: transparent;
		text-underline-offset: 0.25em;
		transition:
			color 150ms ease,
			text-decoration-color 150ms ease;
	}
	.paper-toc-link:hover {
		text-decoration-color: currentcolor;
	}
	@media (pointer: coarse) {
		.paper-toc-link {
			padding-block: 0.5rem;
		}
	}
	.paper-step {
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: 0.3rem;
		border-radius: 1rem;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 1rem 1.1rem;
		transition:
			border-color 180ms ease,
			transform 180ms ease;
	}
	.paper-step:hover {
		border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
		transform: translateY(-1px);
	}
	.paper-step-label {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.paper-step-title {
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		color: var(--strong);
	}
	.paper-abstract {
		border-top: 1px solid var(--line);
		border-bottom: 1px solid var(--line);
		padding: 0.9rem 0;
	}
</style>
