<script lang="ts">
	/** The research behind the site: what the papers found, how large the record is today and
	 *  which questions it can answer. */
	import { onMount } from 'svelte';
	import { flip } from 'svelte/animate';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconChevronDown from '~icons/lucide/chevron-down';
	import IconExternalLink from '~icons/lucide/external-link';
	import { building } from '$app/env';
	import { page } from '$app/state';
	import FilterChips from '#lib/FilterChips.svelte';
	import SearchField from '#lib/SearchField.svelte';
	import EmptyState from '#lib/EmptyState.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import PageShell from '#lib/PageShell.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { m } from '#lib/paraglide/messages.js';
	import { PAPERS } from '#lib/research.js';
	import Composition from '#lib/research/Composition.svelte';
	import CorpusFigures from '#lib/research/CorpusFigures.svelte';
	import EstimateCard from '#lib/research/EstimateCard.svelte';
	import {
		excerpt,
		FINDINGS,
		findingHref,
		findingsOf,
		marks,
		searchFindings
	} from '#lib/research/findings.js';
	import { paperProgress } from '#lib/research/paperProgress.svelte.js';
	import { MEDIA_USES, TEXT_USES, type Use } from '#lib/research/uses.js';
	import { revealing } from '#lib/reveal.js';
	import { viewer } from '#lib/viewer.svelte.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const params = building ? new URLSearchParams() : page.url.searchParams;
	let q = $state(params.get('q') ?? '');
	const query = $derived(q.trim());
	$effect(() => keepInUrl({ q: [query, ''] }));
	onMount(() => {
		paperProgress.ensureLoaded();
		// Decides whether the tools can be opened from here or only read about.
		void viewer.ensure();
	});

	/** The papers are in English, so a topic is an English query behind a translated name. */
	const topics = $derived([
		{ id: 'subscribers', label: m.researchTopicReach() },
		{ id: 'verbatim', label: m.researchTopicCopies() },
		{ id: 'picture', label: m.researchTopicPictures() },
		{ id: 'deletions', label: m.researchTopicDeleted() },
		{ id: 'emoji', label: m.researchTopicEmoji() },
		{ id: 'MNChat', label: m.researchTopicGroup() },
		{ id: 'citation', label: m.researchTopicCitations() },
		{ id: 'advertising', label: m.researchTopicAds() },
		{ id: 'keyword', label: m.researchTopicSearch() }
	]);

	const FEW = 8;
	const hits = $derived(searchFindings(query));
	/** The query whose results are shown in full. */
	let unfolded = $state<string>();
	const shown = $derived(unfolded === query ? hits : hits.slice(0, FEW));

	const media = $derived(data.media.reduce((sum, row) => sum + row.points, 0));

	const sourceOf = (use: Use) =>
		FINDINGS.find((finding) => finding.paper.slug === use.paper && finding.title === use.finding);

	const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	const glide = () => ({
		duration: reduced() ? 0 : 240,
		easing: (t: number) => 1 - (1 - t) ** 3
	});
</script>

{#snippet marked(text: string)}
	{#each marks(text, query) as part, i (i)}{#if part.hit}<mark
				class="rounded-[0.3em] bg-accent/25 px-[0.12em] text-inherit">{part.text}</mark
			>{:else}{part.text}{/if}{/each}
{/snippet}

{#snippet uses(title: string, note: string, list: readonly Use[], tool: string, href: string)}
	<div class="min-w-0">
		<h3 class="text-base font-extrabold text-strong">{title}</h3>
		<p class="mt-1.5 text-sm leading-relaxed text-muted">{note}</p>
		<ul class="mt-[0.9rem]">
			{#each list as use (use.id)}
				{const finding = $derived(sourceOf(use))}
				<li class="border-t border-line last:border-b">
					<details class="group">
						<summary
							class="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-2 leading-[1.35] font-bold text-strong hover:text-accent [&::-webkit-details-marker]:hidden"
						>
							{use.name()}
							<IconChevronDown
								class="size-4 shrink-0 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
								aria-hidden="true"
							/>
						</summary>
						<p class="text-[0.9rem] leading-[1.6] text-ink">{use.text()}</p>
						{#if finding}
							<a
								href={findingHref(finding)}
								class="group mt-3 mb-4 block rounded-[0.9rem] bg-page-2 px-[0.95rem] py-[0.7rem] text-sm"
							>
								<span class="block text-muted">{m.researchUseFinding()}</span>
								<span lang="en" class="block font-bold text-strong group-hover:text-accent"
									>{finding.title}</span
								>
							</a>
						{/if}
					</details>
				</li>
			{/each}
		</ul>
		<a
			class="mt-2 inline-flex min-h-11 items-center gap-[0.4rem] text-sm font-bold text-accent hover:underline"
			{href}
		>
			{viewer.can('apps') ? m.researchOpenTool({ name: tool }) : m.litfassReadGuide()}
			<IconArrowRight class="size-4" aria-hidden="true" />
		</a>
	</div>
{/snippet}

{#key localeState.value}
	{const locale = $derived(localeState.value)}
	<SeoHead
		title="{m.researchTitle()} · MilitärNews"
		description={m.researchLead()}
		path="/research"
	/>

	<PageShell>
		<PageHeader title={m.researchTitle()} lead={m.researchLead()}>
			<SearchField
				bind:value={q}
				label={m.researchSearch()}
				found={query ? m.researchFound({ count: hits.length }) : undefined}
				class="mt-6"
			/>
			<div class="mt-3">
				<FilterChips
					small
					label={m.researchTopicsPick()}
					options={topics}
					value={query}
					onpick={(id) => (q = id === query ? '' : id)}
				/>
			</div>
			{#if locale !== 'en'}
				<p class="mt-3 text-sm text-muted">{m.researchEnglishOnly()}</p>
			{/if}
		</PageHeader>

		{#if query}
			<section aria-label={m.researchSearch()}>
				{#if hits.length}
					<ol class="[&>li:last-child>a]:border-b [&>li:last-child>a]:border-line">
						{#each shown as hit (findingHref(hit))}
							<li animate:flip={glide()}>
								<a
									href={findingHref(hit)}
									lang="en"
									class="group block border-t border-line px-1 py-[0.95rem]"
								>
									<span class="block text-[0.8rem] text-muted">{hit.paper.title}</span>
									<strong
										class="mt-[0.15rem] block text-[1.05rem] leading-[1.35] font-extrabold text-strong group-hover:text-accent"
										>{@render marked(hit.title)}</strong
									>
									<span class="mt-1 block max-w-[48rem] text-[0.9rem] leading-[1.55] text-ink"
										>{@render marked(excerpt(hit, query))}</span
									>
								</a>
							</li>
						{/each}
					</ol>
					{#if hits.length > FEW}
						<button
							type="button"
							class="mt-4 min-h-11 rounded-full border border-line bg-card px-[1.1rem] text-sm font-bold text-strong hover:border-accent"
							aria-expanded={unfolded === query}
							onclick={() => (unfolded = unfolded === query ? undefined : query)}
						>
							{unfolded === query ? m.statsShowFewer() : m.statsShowAll({ count: hits.length })}
						</button>
					{/if}
				{:else}
					<EmptyState title={m.researchNothing({ query })} />
				{/if}
			</section>
		{/if}

		<!-- Hidden, not removed: an estimate and the counted figures outlast a search. -->
		<div hidden={query !== ''}>
			<div
				class="grid gap-5 min-[60rem]:grid-cols-[22rem_minmax(0,1fr)] min-[60rem]:items-start min-[60rem]:gap-6 min-[60rem]:[&>form]:sticky min-[60rem]:[&>form]:top-[calc(var(--site-header)_+_1rem)]"
			>
				<EstimateCard {locale} />

				<section aria-labelledby="research-papers" class="min-w-0">
					<h2 id="research-papers" class="sr-only">{m.researchPapers()}</h2>
					<ul class="grid gap-3">
						{#each PAPERS as paper (paper.slug)}
							{const total = $derived(findingsOf(paper.slug).length)}
							{const done = $derived(paperProgress.of(paper.slug).length)}
							<li>
								<a
									class="group block rounded-[1.25rem] border border-line bg-card px-5 py-[1.1rem] transition-[border-color,translate,scale] duration-[180ms] hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent)_55%,var(--line))] active:scale-[0.99] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100"
									href="/research/{paper.slug}"
								>
									<strong
										lang="en"
										class="block text-[1.1rem] leading-[1.3] font-extrabold tracking-[-0.01em] text-strong group-hover:text-accent"
										>{paper.title}</strong
									>
									<span class="mt-[0.35rem] block text-sm leading-[1.55] text-muted" lang="en"
										>{paper.summary}</span
									>
									<span
										class="mt-[0.6rem] flex flex-wrap items-center gap-x-[0.9rem] gap-y-[0.2rem] text-[0.8rem] font-semibold text-ink tabular-nums"
									>
										<span lang="en">{paper.date}</span>
										<span>{m.researchPaperMeta({ pages: paper.pages, findings: total })}</span>
									</span>
									{#if done}
										<span
											class="mt-[0.6rem] flex flex-wrap items-center gap-x-[0.9rem] gap-y-[0.2rem] text-[0.8rem] font-semibold text-ink tabular-nums"
										>
											<span
												class="h-[0.3rem] w-24 overflow-hidden rounded-full bg-line"
												aria-hidden="true"
											>
												<span
													class="block h-full origin-left rounded-full bg-accent transition-transform duration-[250ms] ease-out motion-reduce:transition-none"
													style:transform="scaleX({done / total})"
												></span>
											</span>
											{m.researchReadCount({ done, total })}
										</span>
									{/if}
								</a>
							</li>
						{/each}
					</ul>
				</section>
			</div>

			<section aria-labelledby="research-corpus" class="mt-14" {@attach revealing({ y: 14 })}>
				<h2
					id="research-corpus"
					class="scroll-mt-[calc(var(--site-header)_+_1.5rem)] text-[1.35rem] font-extrabold tracking-[-0.015em] text-strong"
				>
					{m.researchCorpus()}
				</h2>
				<div class="mt-4">
					<CorpusFigures {media} mediaAt={data.at} {locale} />
				</div>
			</section>

			<section aria-labelledby="research-languages" class="mt-14" {@attach revealing({ y: 14 })}>
				<h2
					id="research-languages"
					class="scroll-mt-[calc(var(--site-header)_+_1.5rem)] text-[1.35rem] font-extrabold tracking-[-0.015em] text-strong"
				>
					{m.researchComposition()}
				</h2>
				<p class="mt-[0.35rem] max-w-[44rem] text-[0.9rem] leading-[1.6] text-muted">
					{m.researchCompositionNote()}
				</p>
				<div class="mt-4">
					<Composition languages={data.languages} regions={data.regions} at={data.at} {locale} />
				</div>
			</section>

			<section aria-labelledby="research-uses" class="mt-14" {@attach revealing({ y: 14 })}>
				<h2
					id="research-uses"
					class="scroll-mt-[calc(var(--site-header)_+_1.5rem)] text-[1.35rem] font-extrabold tracking-[-0.015em] text-strong"
				>
					{m.researchUses()}
				</h2>
				<div class="mt-4 grid gap-x-10 gap-y-8 md:grid-cols-2">
					<div id="research-text" class="scroll-mt-[calc(var(--site-header)_+_1.5rem)]">
						{@render uses(
							m.researchUsesText(),
							m.researchUsesTextNote(),
							TEXT_USES,
							'Newsmix',
							viewer.can('apps') ? '/newsmix' : '/docs/newsmix'
						)}
					</div>
					<div id="research-media" class="scroll-mt-[calc(var(--site-header)_+_1.5rem)]">
						{@render uses(
							m.researchUsesMedia(),
							m.researchUsesMediaNote(),
							MEDIA_USES,
							'Viz',
							viewer.can('apps') ? '/viz' : '/docs/viz'
						)}
					</div>
				</div>
			</section>

			<section aria-labelledby="research-stack" class="mt-14" {@attach revealing({ y: 14 })}>
				<h2
					id="research-stack"
					class="scroll-mt-[calc(var(--site-header)_+_1.5rem)] text-[1.35rem] font-extrabold tracking-[-0.015em] text-strong"
				>
					{m.researchLayers()}
				</h2>
				<p class="mt-[0.35rem] max-w-[44rem] text-[0.9rem] leading-[1.6] text-muted">
					{m.researchLayersNote()}
				</p>
				<ol class="mt-5 grid gap-9 min-[60rem]:grid-cols-3 min-[60rem]:gap-10">
					<li class="relative grid gap-3 min-[60rem]:content-center">
						<div class="rounded-2xl border border-line bg-card px-[1.1rem] py-[0.95rem]">
							<h3 class="text-[0.95rem] font-extrabold text-strong">Newsmix</h3>
							<p class="mt-1 text-[0.85rem] leading-[1.55] text-muted">
								{m.researchLayerNewsmix()}
							</p>
						</div>
						<div class="rounded-2xl border border-line bg-card px-[1.1rem] py-[0.95rem]">
							<h3 class="text-[0.95rem] font-extrabold text-strong">Viz</h3>
							<p class="mt-1 text-[0.85rem] leading-[1.55] text-muted">{m.researchLayerViz()}</p>
						</div>
					</li>
					<li
						class="relative grid gap-3 min-[60rem]:content-center before:absolute before:-top-[1.6rem] before:left-[1.6rem] before:size-[0.6rem] before:rotate-45 before:border-r-2 before:border-b-2 before:border-solid before:border-accent before:content-[''] min-[60rem]:before:top-[calc(50%_-_0.3rem)] min-[60rem]:before:-left-[1.7rem] min-[60rem]:before:-rotate-45"
					>
						<div class="rounded-2xl border border-line bg-card px-[1.1rem] py-[0.95rem]">
							<h3 class="text-[0.95rem] font-extrabold text-strong">mn-rag</h3>
							<p class="mt-1 text-[0.85rem] leading-[1.55] text-muted">{m.researchLayerRag()}</p>
						</div>
					</li>
					<li
						id="research-chats"
						class="relative grid scroll-mt-[calc(var(--site-header)_+_1.5rem)] gap-3 min-[60rem]:content-center before:absolute before:-top-[1.6rem] before:left-[1.6rem] before:size-[0.6rem] before:rotate-45 before:border-r-2 before:border-b-2 before:border-solid before:border-accent before:content-[''] min-[60rem]:before:top-[calc(50%_-_0.3rem)] min-[60rem]:before:-left-[1.7rem] min-[60rem]:before:-rotate-45"
					>
						<div class="rounded-2xl border border-line bg-card px-[1.1rem] py-[0.95rem]">
							<h3 class="text-[0.95rem] font-extrabold text-strong">
								{m.researchLayerChatsName()}
							</h3>
							<p class="mt-1 text-[0.85rem] leading-[1.55] text-muted">{m.researchLayerChats()}</p>
						</div>
					</li>
				</ol>
				<ul class="mt-6 grid gap-x-10 gap-y-5 md:grid-cols-2">
					{#each [{ name: 'ptb-llm-chat', kind: m.researchBot(), text: m.researchBotText() }, { name: 'tg-llm-chat', kind: m.researchUserbot(), text: m.researchUserbotText() }] as bot (bot.name)}
						<li class="text-sm leading-relaxed text-muted">
							<h3 class="text-base font-extrabold text-strong">{bot.kind}</h3>
							<p class="mt-1">{bot.text}</p>
							<a
								class="mt-2 inline-flex min-h-11 items-center gap-[0.4rem] text-sm font-bold text-accent hover:underline"
								href="https://github.com/militaernews/{bot.name}"
								target="_blank"
								rel="noopener noreferrer"
							>
								{bot.name} · GitHub
								<IconExternalLink class="size-4" aria-hidden="true" />
							</a>
						</li>
					{/each}
				</ul>
			</section>

			<section aria-labelledby="research-use" class="mt-14" {@attach revealing({ y: 14 })}>
				<h2
					id="research-use"
					class="scroll-mt-[calc(var(--site-header)_+_1.5rem)] text-[1.35rem] font-extrabold tracking-[-0.015em] text-strong"
				>
					{m.researchUse()}
				</h2>
				<div class="mt-3 max-w-3xl space-y-3 leading-relaxed text-ink">
					<p>{m.researchUseText()}</p>
					<p>{m.researchUseCheck()}</p>
				</div>
			</section>
		</div>
	</PageShell>
{/key}
