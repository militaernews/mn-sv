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
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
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
	{#each marks(text, query) as part, i (i)}{#if part.hit}<mark>{part.text}</mark
			>{:else}{part.text}{/if}{/each}
{/snippet}

{#snippet uses(title: string, note: string, list: readonly Use[], tool: string, href: string)}
	<div class="min-w-0">
		<h3 class="text-base font-extrabold text-[var(--strong)]">{title}</h3>
		<p class="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">{note}</p>
		<ul class="uses">
			{#each list as use (use.id)}
				{const finding = $derived(sourceOf(use))}
				<li>
					<details>
						<summary>
							{use.name()}
							<IconChevronDown class="size-4 shrink-0" aria-hidden="true" />
						</summary>
						<p>{use.text()}</p>
						{#if finding}
							<a href={findingHref(finding)}>
								<span>{m.researchUseFinding()}</span>
								<span lang="en">{finding.title}</span>
							</a>
						{/if}
					</details>
				</li>
			{/each}
		</ul>
		<a class="onward" {href}>
			{viewer.can('apps') ? m.researchOpenTool({ name: tool }) : m.litfassReadGuide()}
			<IconArrowRight class="size-4" aria-hidden="true" />
		</a>
	</div>
{/snippet}

<SeoHead
	title="{m.researchTitle()} · MilitärNews"
	description={m.researchLead()}
	path="/research"
/>

{#key localeState.value}
	{const locale = $derived(localeState.value)}
	<main class="mx-auto w-full max-w-5xl min-w-0 px-4 pb-16 sm:px-6">
		<header class="pt-8 pb-6 sm:pt-12">
			<h1 class="text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
				{m.researchTitle()}
			</h1>
			<p class="mt-3 max-w-2xl leading-relaxed text-pretty text-[var(--muted)]">
				{m.researchLead()}
			</p>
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
				<p class="mt-3 text-sm text-[var(--muted)]">{m.researchEnglishOnly()}</p>
			{/if}
		</header>

		{#if query}
			<section aria-label={m.researchSearch()}>
				{#if hits.length}
					<ol class="hits">
						{#each shown as hit (findingHref(hit))}
							<li animate:flip={glide()}>
								<a href={findingHref(hit)} lang="en">
									<span class="from">{hit.paper.title}</span>
									<strong>{@render marked(hit.title)}</strong>
									<span class="part">{@render marked(excerpt(hit, query))}</span>
								</a>
							</li>
						{/each}
					</ol>
					{#if hits.length > FEW}
						<button
							type="button"
							class="more"
							aria-expanded={unfolded === query}
							onclick={() => (unfolded = unfolded === query ? undefined : query)}
						>
							{unfolded === query ? m.statsShowFewer() : m.statsShowAll({ count: hits.length })}
						</button>
					{/if}
				{:else}
					<p class="empty">{m.researchNothing({ query })}</p>
				{/if}
			</section>
		{/if}

		<!-- Hidden, not removed: an estimate and the counted figures outlast a search. -->
		<div hidden={query !== ''}>
			<div class="opening">
				<EstimateCard {locale} />

				<section aria-labelledby="research-papers" class="min-w-0">
					<h2 id="research-papers" class="sr-only">{m.researchPapers()}</h2>
					<ul class="grid gap-3">
						{#each PAPERS as paper (paper.slug)}
							{const total = $derived(findingsOf(paper.slug).length)}
							{const done = $derived(paperProgress.of(paper.slug).length)}
							<li>
								<a class="paper" href="/research/{paper.slug}">
									<strong lang="en">{paper.title}</strong>
									<span class="about" lang="en">{paper.summary}</span>
									<span class="facts">
										<span lang="en">{paper.date}</span>
										<span>{m.researchPaperMeta({ pages: paper.pages, findings: total })}</span>
									</span>
									{#if done}
										<span class="way">
											<span class="rail" aria-hidden="true">
												<span style:transform="scaleX({done / total})"></span>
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

			<section aria-labelledby="research-corpus" class="chapter" {@attach revealing({ y: 14 })}>
				<h2 id="research-corpus" class="heading">{m.researchCorpus()}</h2>
				<div class="mt-4">
					<CorpusFigures {media} mediaAt={data.at} {locale} />
				</div>
			</section>

			<section aria-labelledby="research-languages" class="chapter" {@attach revealing({ y: 14 })}>
				<h2 id="research-languages" class="heading">{m.researchComposition()}</h2>
				<p class="lead">{m.researchCompositionNote()}</p>
				<div class="mt-4">
					<Composition languages={data.languages} regions={data.regions} at={data.at} {locale} />
				</div>
			</section>

			<section aria-labelledby="research-uses" class="chapter" {@attach revealing({ y: 14 })}>
				<h2 id="research-uses" class="heading">{m.researchUses()}</h2>
				<div class="mt-4 grid gap-x-10 gap-y-8 md:grid-cols-2">
					<div id="research-text" class="anchor">
						{@render uses(
							m.researchUsesText(),
							m.researchUsesTextNote(),
							TEXT_USES,
							'Newsmix',
							viewer.can('apps') ? '/newsmix' : '/docs/newsmix'
						)}
					</div>
					<div id="research-media" class="anchor">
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

			<section aria-labelledby="research-stack" class="chapter" {@attach revealing({ y: 14 })}>
				<h2 id="research-stack" class="heading">{m.researchLayers()}</h2>
				<p class="lead">{m.researchLayersNote()}</p>
				<ol class="layers">
					<li>
						<div>
							<h3>Newsmix</h3>
							<p>{m.researchLayerNewsmix()}</p>
						</div>
						<div>
							<h3>Viz</h3>
							<p>{m.researchLayerViz()}</p>
						</div>
					</li>
					<li>
						<div>
							<h3>mn-rag</h3>
							<p>{m.researchLayerRag()}</p>
						</div>
					</li>
					<li id="research-chats" class="anchor">
						<div>
							<h3>{m.researchLayerChatsName()}</h3>
							<p>{m.researchLayerChats()}</p>
						</div>
					</li>
				</ol>
				<ul class="mt-6 grid gap-x-10 gap-y-5 md:grid-cols-2">
					{#each [{ name: 'ptb-llm-chat', kind: m.researchBot(), text: m.researchBotText() }, { name: 'tg-llm-chat', kind: m.researchUserbot(), text: m.researchUserbotText() }] as bot (bot.name)}
						<li class="text-sm leading-relaxed text-[var(--muted)]">
							<h3 class="text-base font-extrabold text-[var(--strong)]">{bot.kind}</h3>
							<p class="mt-1">{bot.text}</p>
							<a
								class="onward"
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

			<section aria-labelledby="research-use" class="chapter" {@attach revealing({ y: 14 })}>
				<h2 id="research-use" class="heading">{m.researchUse()}</h2>
				<div class="mt-3 max-w-3xl space-y-3 leading-relaxed text-[var(--ink)]">
					<p>{m.researchUseText()}</p>
					<p>{m.researchUseCheck()}</p>
				</div>
			</section>
		</div>

		<SiteFooter />
	</main>
{/key}

<style>
	.heading {
		scroll-margin-top: calc(var(--site-header, 4rem) + 1.5rem);
		font-size: 1.35rem;
		font-weight: 800;
		letter-spacing: -0.015em;
		color: var(--strong);
	}
	.anchor {
		scroll-margin-top: calc(var(--site-header, 4rem) + 1.5rem);
	}
	.lead {
		margin-top: 0.35rem;
		max-width: 44rem;
		font-size: 0.9rem;
		line-height: 1.6;
		color: var(--muted);
	}
	.chapter {
		margin-top: 3.5rem;
	}

	/* The question beside the papers that answer it. */
	.opening {
		display: grid;
		gap: 1.25rem;
	}
	.paper {
		display: block;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.1rem 1.25rem;
		transition:
			border-color 180ms ease,
			transform 180ms ease;
	}
	.paper:hover {
		border-color: color-mix(in srgb, var(--accent) 55%, var(--line));
		transform: translateY(-2px);
	}
	.paper:active {
		transform: scale(0.99);
	}
	.paper strong {
		display: block;
		font-size: 1.1rem;
		font-weight: 800;
		letter-spacing: -0.01em;
		line-height: 1.3;
		color: var(--strong);
	}
	.paper:hover strong {
		color: var(--accent);
	}
	.about {
		display: block;
		margin-top: 0.35rem;
		font-size: 0.875rem;
		line-height: 1.55;
		color: var(--muted);
	}
	.facts,
	.way {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem 0.9rem;
		margin-top: 0.6rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}
	.rail {
		width: 6rem;
		height: 0.3rem;
		overflow: hidden;
		border-radius: 999px;
		background: var(--line);
	}
	.rail > span {
		display: block;
		height: 100%;
		border-radius: 999px;
		background: var(--accent);
		transform-origin: 0 50%;
		transition: transform 250ms ease-out;
	}
	@media (min-width: 60rem) {
		.opening {
			grid-template-columns: 22rem minmax(0, 1fr);
			align-items: start;
			gap: 1.5rem;
		}
		.opening > :global(form) {
			position: sticky;
			top: calc(var(--site-header, 4rem) + 1rem);
		}
	}

	.hits a {
		display: block;
		border-top: 1px solid var(--line);
		padding: 0.95rem 0.25rem;
	}
	.hits li:last-child a {
		border-bottom: 1px solid var(--line);
	}
	.hits .from {
		display: block;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.hits strong {
		display: block;
		margin-top: 0.15rem;
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1.35;
		color: var(--strong);
	}
	.hits a:hover strong {
		color: var(--accent);
	}
	.hits .part {
		display: block;
		margin-top: 0.25rem;
		max-width: 48rem;
		font-size: 0.9rem;
		line-height: 1.55;
		color: var(--ink);
	}
	mark {
		border-radius: 0.2rem;
		background: var(--accent-soft);
		color: inherit;
		box-shadow: 0 0 0 2px var(--accent-soft);
	}
	.empty {
		border-radius: 1.25rem;
		background: var(--bg-2);
		padding: 1.5rem;
		line-height: 1.6;
		color: var(--ink);
	}
	.more {
		margin-top: 1rem;
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding-inline: 1.1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
	}
	.more:hover {
		border-color: var(--accent);
	}

	.uses {
		margin-top: 0.9rem;
	}
	.uses li {
		border-top: 1px solid var(--line);
	}
	.uses li:last-child {
		border-bottom: 1px solid var(--line);
	}
	.uses summary {
		display: flex;
		min-height: 3rem;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding-block: 0.5rem;
		font-weight: 700;
		line-height: 1.35;
		color: var(--strong);
		cursor: pointer;
		list-style: none;
	}
	.uses summary::-webkit-details-marker {
		display: none;
	}
	.uses summary:hover {
		color: var(--accent);
	}
	.uses summary :global(svg) {
		transition: transform 200ms ease;
	}
	.uses details[open] summary :global(svg) {
		transform: rotate(180deg);
	}
	.uses details p {
		font-size: 0.9rem;
		line-height: 1.6;
		color: var(--ink);
	}
	.uses details a {
		display: block;
		margin-block: 0.75rem 1rem;
		border-radius: 0.9rem;
		background: var(--bg-2);
		padding: 0.7rem 0.95rem;
		font-size: 0.875rem;
	}
	.uses details a span {
		display: block;
		color: var(--muted);
	}
	.uses details a span + span {
		font-weight: 700;
		color: var(--strong);
	}
	.uses details a:hover span + span {
		color: var(--accent);
	}
	.onward {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		margin-top: 0.5rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.onward:hover {
		text-decoration: underline;
	}

	/* Two collectors, one index, two ways to ask: the arrows show which way things go. */
	.layers {
		display: grid;
		gap: 2.25rem;
		margin-top: 1.25rem;
	}
	.layers li {
		position: relative;
		display: grid;
		gap: 0.75rem;
	}
	.layers li > div {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.95rem 1.1rem;
	}
	.layers li + li::before {
		content: '';
		position: absolute;
		top: -1.6rem;
		left: 1.6rem;
		width: 0.6rem;
		height: 0.6rem;
		border: solid var(--accent);
		border-width: 0 2px 2px 0;
		transform: rotate(45deg);
	}
	.layers h3 {
		font-size: 0.95rem;
		font-weight: 800;
		color: var(--strong);
	}
	.layers p {
		margin-top: 0.25rem;
		font-size: 0.85rem;
		line-height: 1.55;
		color: var(--muted);
	}
	@media (min-width: 60rem) {
		.layers {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 2.5rem;
		}
		.layers li {
			align-content: center;
		}
		.layers li + li::before {
			top: calc(50% - 0.3rem);
			left: -1.7rem;
			transform: rotate(-45deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.paper,
		.rail > span,
		.uses summary :global(svg) {
			transition: none;
		}
		.paper:hover,
		.paper:active {
			transform: none;
		}
	}
</style>
