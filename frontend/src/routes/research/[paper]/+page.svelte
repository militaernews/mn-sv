<script lang="ts">
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconDownload from '~icons/lucide/download';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { PAPERS } from '#lib/research.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const paper = $derived(data.paper);
	const others = $derived(PAPERS.filter((other) => other.slug !== paper.slug));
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

	<div class="mt-10 max-w-3xl">
		<section aria-labelledby="paper-abstract">
			<h2 class="paper-heading" id="paper-abstract">{m.researchAbstract()}</h2>
			<p class="paper-abstract mt-3 text-[0.95rem] leading-relaxed text-[var(--muted)]">
				{paper.abstract}
			</p>
		</section>

		<section class="mt-8" aria-labelledby="paper-topics">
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
	.paper-abstract {
		border-top: 1px solid var(--line);
		border-bottom: 1px solid var(--line);
		padding: 0.9rem 0;
	}
</style>
