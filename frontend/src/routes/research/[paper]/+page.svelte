<script lang="ts">
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconDownload from '~icons/lucide/download';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconFileText from '~icons/lucide/file-text';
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

<main class="mx-auto w-full max-w-5xl min-w-0 px-4 pt-10 pb-16 sm:px-6">
	<a
		href="/research"
		class="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--muted)] transition hover:text-[var(--strong)]"
	>
		<IconArrowLeft class="size-4" aria-hidden="true" />
		{m.researchTitle()}
	</a>

	<header class="mt-5 max-w-3xl">
		<p class="paper-eyebrow">{paper.kind} · {paper.date} · {paper.pages} pp.</p>
		<h1 class="editorial-title mt-2 text-3xl font-extrabold text-[var(--strong)] sm:text-4xl">
			{paper.title}
		</h1>
		<p class="mt-3 text-lg leading-relaxed text-[var(--muted)]">{paper.summary}</p>
	</header>

	<div class="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
		<div class="min-w-0">
			<section aria-labelledby="paper-abstract">
				<h2 class="paper-heading" id="paper-abstract">Abstract</h2>
				<div class="paper-abstract mt-3">
					<p class="leading-relaxed text-[var(--muted)]">{paper.abstract}</p>
				</div>
			</section>

			<section class="mt-8" aria-labelledby="paper-topics">
				<h2 class="paper-heading" id="paper-topics">What it looks into</h2>
				<ul class="mt-3 flex flex-wrap gap-2">
					{#each paper.tags as tag (tag)}
						<li
							class="rounded-full border border-[var(--line)] bg-[var(--bg-2)] px-3 py-1 text-xs font-semibold text-[var(--muted)]"
						>
							{tag}
						</li>
					{/each}
				</ul>
			</section>
		</div>

		<aside class="lg:sticky lg:top-24" aria-label="Paper download">
			<div class="paper-card">
				<span class="paper-icon"><IconFileText class="size-5" aria-hidden="true" /></span>
				<p class="mt-2 text-sm font-bold text-[var(--strong)]">{paper.title}</p>
				<dl class="mt-3 grid gap-1 text-xs text-[var(--muted)]">
					<div class="flex justify-between gap-2">
						<dt>{paper.kind}</dt>
						<dd class="font-semibold text-[var(--strong)]">PDF</dd>
					</div>
					<div class="flex justify-between gap-2">
						<dt>Published</dt>
						<dd class="font-semibold text-[var(--strong)]">{paper.date}</dd>
					</div>
					<div class="flex justify-between gap-2">
						<dt>Length</dt>
						<dd class="font-semibold text-[var(--strong)]">{paper.pages} pp.</dd>
					</div>
				</dl>
				<a class="btn btn-primary mt-4 w-full gap-2" href="/research/{paper.file}" download>
					<IconDownload class="size-4" aria-hidden="true" />
					Download PDF
				</a>
				<p class="mt-2 text-[0.65rem] leading-snug text-[var(--muted)]">
					Typeset in LaTeX. The sources live in the research repository.
				</p>
			</div>
		</aside>
	</div>

	{#if others.length}
		<section class="mt-10 border-t border-[var(--line)] pt-6" aria-labelledby="more-papers">
			<h2 id="more-papers" class="paper-heading">More papers</h2>
			<ul class="mt-3 grid gap-2 sm:grid-cols-2">
				{#each others as other (other.slug)}
					<li>
						<a
							href="/research/{other.slug}"
							class="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm font-semibold text-[var(--strong)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
						>
							<span class="min-w-0 truncate">{other.title}</span>
							<IconChevronRight class="size-4 shrink-0" aria-hidden="true" />
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<SiteFooter />
</main>

<style>
	.paper-eyebrow {
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.paper-heading {
		scroll-margin-top: 5rem;
		font-size: 0.8rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.paper-abstract {
		border-left: 3px solid var(--accent);
		padding-left: 1rem;
	}
	.paper-card {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1rem;
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
	}
	.paper-icon {
		display: grid;
		width: 2.4rem;
		height: 2.4rem;
		place-items: center;
		border-radius: 0.7rem;
		background: var(--accent-soft);
		color: var(--accent);
	}
</style>
