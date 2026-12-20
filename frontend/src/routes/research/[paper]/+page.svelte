<script lang="ts">
	import IconArrowLeft from '~icons/lucide/arrow-left';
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
	const others = $derived(PAPERS.filter((other) => other.slug !== paper.slug));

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
		...(references.length ? [{ anchor: 'paper-references', label: m.researchReferences() }] : []),
		{ anchor: 'paper-topics', label: m.researchTopics() },
		{ anchor: 'paper-details', label: m.researchDetails() }
	]);
</script>

<SeoHead
	title="{paper.title} · {m.researchTitle()} · MilitärNews"
	description={paper.summary}
	path="/research/{paper.slug}"
/>

<main class="mx-auto w-full max-w-4xl min-w-0 px-4 pt-10 pb-16 sm:px-6">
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

	<nav class="mt-8 border-y border-[var(--line)] py-2" aria-label={m.researchOnThisPage()}>
		<ul class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
			{#each toc as entry (entry.anchor)}
				<li>
					<a
						href="#{entry.anchor}"
						class="paper-toc-link text-[var(--muted)] underline decoration-transparent underline-offset-4 transition hover:text-[var(--strong)] hover:decoration-current"
						>{entry.label}</a
					>
				</li>
			{/each}
		</ul>
		{#if parts.length}
			<ul class="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs" aria-label={m.researchInsights()}>
				{#each parts as part (part.anchor)}
					<li>
						<a
							href="#{part.anchor}"
							class="paper-toc-link text-[var(--muted)] underline decoration-transparent underline-offset-4 transition hover:text-[var(--strong)] hover:decoration-current"
							>{part.title}</a
						>
					</li>
				{/each}
			</ul>
		{/if}
	</nav>

	<div class="mt-8 max-w-3xl">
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

		<section class="mt-10" aria-labelledby="paper-topics">
			<h2 class="paper-heading" id="paper-topics">{m.researchTopics()}</h2>
			<p class="mt-2 text-sm leading-relaxed text-[var(--muted)]">
				{paper.tags.join(', ')}
			</p>
		</section>

		<section class="mt-8" aria-labelledby="paper-details">
			<h2 class="paper-heading" id="paper-details">{m.researchDetails()}</h2>
			<dl class="mt-2 border-t border-[var(--line)] text-sm">
				<div class="flex justify-between gap-4 border-b border-[var(--line)] py-1.5">
					<dt class="text-[var(--muted)]">{m.researchType()}</dt>
					<dd class="font-semibold text-[var(--strong)]">{paper.kind}</dd>
				</div>
				<div class="flex justify-between gap-4 border-b border-[var(--line)] py-1.5">
					<dt class="text-[var(--muted)]">{m.researchPublished()}</dt>
					<dd class="font-semibold text-[var(--strong)]">{paper.date}</dd>
				</div>
				<div class="flex justify-between gap-4 border-b border-[var(--line)] py-1.5">
					<dt class="text-[var(--muted)]">{m.researchLength()}</dt>
					<dd class="font-semibold text-[var(--strong)]">
						{m.researchPages({ pages: paper.pages })}
					</dd>
				</div>
				<div class="flex justify-between gap-4 border-b border-[var(--line)] py-1.5">
					<dt class="text-[var(--muted)]">{m.researchFile()}</dt>
					<dd class="font-mono text-xs font-semibold text-[var(--strong)]">{paper.file}</dd>
				</div>
			</dl>
		</section>
	</div>

	{#if others.length}
		<section class="mt-12 border-t border-[var(--line)] pt-6" aria-labelledby="more-papers">
			<h2 id="more-papers" class="paper-heading">{m.researchMorePapers()}</h2>
			<ul class="mt-3 divide-y divide-[var(--line)] border-y border-[var(--line)]">
				{#each others as other (other.slug)}
					<li>
						<a
							href="/research/{other.slug}"
							class="group flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3"
						>
							<span
								class="font-semibold text-[var(--strong)] underline decoration-transparent underline-offset-4 transition group-hover:text-[var(--accent)] group-hover:decoration-current"
								>{other.title}</span
							>
							<span class="text-xs text-[var(--muted)]">{other.date} · {other.pages} pp.</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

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
	}
	@media (pointer: coarse) {
		.paper-toc-link {
			padding-block: 0.5rem;
		}
	}
	.paper-abstract {
		border-top: 1px solid var(--line);
		border-bottom: 1px solid var(--line);
		padding: 0.9rem 0;
	}
</style>
