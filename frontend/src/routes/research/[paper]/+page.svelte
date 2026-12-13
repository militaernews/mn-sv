<script lang="ts">
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconDownload from '~icons/lucide/download';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const paper = $derived(data.paper);
</script>

<SeoHead
	title="{paper.title} · {m.researchTitle()} · MilitärNews"
	description={paper.summary}
	path="/research/{paper.slug}"
/>

<main class="mx-auto w-full max-w-3xl min-w-0 px-4 pt-10 pb-16 sm:px-6">
	<a
		href="/research"
		class="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--muted)] transition hover:text-[var(--strong)]"
	>
		<IconArrowLeft class="size-4" aria-hidden="true" />
		{m.researchTitle()}
	</a>

	<header class="mt-5">
		<p class="paper-eyebrow">{paper.kind} · {paper.date} · {paper.pages} pp.</p>
		<h1 class="editorial-title mt-2 text-3xl font-extrabold text-[var(--strong)] sm:text-4xl">
			{paper.title}
		</h1>
		<p class="mt-3 text-lg leading-relaxed text-[var(--muted)]">{paper.summary}</p>
	</header>

	<section class="mt-8" aria-labelledby="paper-abstract">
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

	<a class="btn btn-primary mt-8 gap-2" href="/research/{paper.file}" download>
		<IconDownload class="size-4" aria-hidden="true" />
		Download PDF
	</a>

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
</style>
