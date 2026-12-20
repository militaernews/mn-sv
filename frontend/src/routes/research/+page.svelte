<script lang="ts">
	/** Why the MilitärNews corpus exists: what Newsmix and viz make measurable,
	 *  and where the local-LLM chat interfaces come in. */
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconFileText from '~icons/lucide/file-text';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { languageName } from '#lib/newsmix/analysis.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import { PAPERS } from '#lib/research.js';
	import { PAPER_CONTENT } from '#lib/paperContent.js';
	import { paperReferences } from '#lib/paperReferences.js';
	import { reveal } from '#lib/reveal.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const locale = $derived(localeState.value);
	const mediaPoints = $derived(data.media.reduce((sum, row) => sum + row.points, 0));
	const languages = $derived(
		data.languages.map((row) => ({
			...row,
			name: row.language ? languageName(row.language, locale) : m.statsUnknown()
		}))
	);
	const regions = $derived(
		data.regions.map((row) => ({
			...row,
			name: regionName(row.region, locale) || row.region,
			flag: regionFlag(row.region)
		}))
	);
	const year = (epoch: number) => new Date(epoch * 1000).getUTCFullYear();
	/** The companion totals across all papers, for the hero chips. */
	const totals = PAPERS.reduce(
		(sum, paper) => {
			const content = PAPER_CONTENT[paper.slug];
			if (content) {
				sum.insights += content.parts.reduce((n, part) => n + part.insights.length, 0);
				sum.references += paperReferences(paper.slug).length;
			}
			return sum;
		},
		{ insights: 0, references: 0 }
	);
	const figuresOf = (corpus: Awaited<PageData['corpus']>) =>
		corpus
			? [
					{
						value: full(corpus.channels, locale),
						label: 'Tracked channels',
						note: `${full(corpus.active, locale)} marked active`
					},
					{
						value: full(corpus.texts, locale),
						label: 'Post texts',
						note: `in ${full(corpus.languages, locale)} languages`
					},
					{
						value: full(mediaPoints, locale),
						label: 'Media items indexed',
						note: `in ${full(data.media.length, locale)} collections`
					},
					{
						value: full(corpus.readings, locale),
						label: 'Engagement readings',
						note: 'views, reactions and forwards'
					},
					{
						value: full(corpus.citations, locale),
						label: 'Citation edges',
						note: 'directed and weighted'
					},
					{
						value: `${year(corpus.firstPost)}–${year(corpus.lastPost)}`,
						label: 'Observation window',
						note: 'first to last stored post'
					}
				]
			: [];

	const bots = [
		{
			name: 'ptb-llm-chat',
			kind: 'Bot API bot',
			href: 'https://github.com/militaernews/ptb-llm-chat',
			text: 'Runs as a normal Telegram bot, so it works in a private chat, a group or a topic, and everyone with access talks to the same model. The bot holds no user session and only sees what you send it, which makes it the shared, auditable interface for a team.'
		},
		{
			name: 'tg-llm-chat',
			kind: 'Userbot',
			href: 'https://github.com/militaernews/tg-llm-chat',
			text: 'Runs on your own Telegram account through a user session, so it can read what your account can read: forwards, saved messages, channel history. It is the personal research tool. You point it at material you already have access to, and no copy leaves your machine.'
		}
	];

	const layers = [
		{
			name: 'Newsmix',
			what: 'Texts, engagement, edits and deletions from hundreds of Telegram news channels, with source profiles and a citation graph.'
		},
		{
			name: 'Viz',
			what: 'Every picture and video embedded with CLIP, searchable by image or by words, with the earliest known post and all reposts.'
		},
		{
			name: 'mn-rag',
			what: 'Chunks the texts, embeds them with a local model and answers similarity search over a vector store.'
		},
		{
			name: 'LLM chats',
			what: 'ptb-llm-chat and tg-llm-chat put a local model in front of that retrieval, inside Telegram.'
		}
	];

	const textUses = [
		{
			term: 'Propagation and citation',
			text: 'Who cites whom, how fast a claim travels from channel to channel, and which sources act as hubs. The citation graph is directed and weighted, so it supports the usual network measures: in- and out-degree, centrality, communities.'
		},
		{
			term: 'Cross-lingual framing',
			text: 'The same event reported in different languages by channels in different countries can be compared word by word, since every text keeps its language.'
		},
		{
			term: 'Attention and reach',
			text: 'Engagement rate per post and per subscriber (ERR, with a 24-hour variant), forward share and view curves describe how much a message landed, independent of how loud it was.'
		},
		{
			term: 'Corrections and deletion',
			text: 'Edits and deletions are stored with the preserved original text, so the record shows what was changed or withdrawn. That is rare in media research.'
		},
		{
			term: 'Training data',
			text: 'Millions of parallel texts in several languages feed translation, classification and summarisation experiments, and the per-channel analysis (category, official status, factuality notes) gives them labels.'
		}
	];

	const mediaUses = [
		{
			term: 'Origin and spread of a picture',
			text: 'The earliest known post is the origin estimate; reposts ordered by time are the diffusion trace of one visual item across channels and languages.'
		},
		{
			term: 'Reuse and manipulation',
			text: 'Items that reappear weeks later, or in a completely different context, are exactly the cases where a picture gets recycled for a new story.'
		},
		{
			term: 'Deduplication',
			text: 'Near-duplicates across channels can be collapsed into one item, which is both a cleaner corpus and the basis for studies of meme families.'
		},
		{
			term: 'Multimodal retrieval benchmarks',
			text: 'A large, real, multilingual image-text pair set with timestamps is what cross-modal retrieval research keeps asking for.'
		}
	];
</script>

<SeoHead
	title="{m.researchTitle()} · MilitärNews"
	description={m.researchText()}
	path="/research"
/>

<main class="mx-auto w-full max-w-4xl min-w-0 px-4 pt-10 pb-16 sm:px-6">
	<header class="max-w-3xl" use:reveal={{ y: 18 }}>
		<h1 class="editorial-title text-4xl font-extrabold text-[var(--strong)] sm:text-5xl">
			{m.researchTitle()}
		</h1>
		<p class="mt-3 text-lg leading-relaxed text-[var(--muted)]">
			MilitärNews runs a continuous observation of public Telegram news channels: what they publish,
			how many people see it, which pictures recur, and who cites whom. The tools on this site are
			also instruments for studying that record. This page describes what the corpus can measure and
			how the parts fit together.
		</p>
		<ul class="mt-5 flex flex-wrap gap-2">
			{#each [`${PAPERS.length} papers`, `${totals.insights} insights`, `${totals.references} references`] as chip (chip)}
				<li class="research-hero-chip">{chip}</li>
			{/each}
		</ul>
	</header>

	<nav class="mt-8 border-y border-[var(--line)] py-2" aria-label="On this page">
		<ul class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
			{#each [['research-papers', 'Papers'], ['research-corpus', 'Corpus'], ['research-languages', 'Languages and countries'], ['research-text', 'Text'], ['research-media', 'Media'], ['research-chats', 'Chats'], ['research-stack', 'Layers'], ['research-use', 'Collection and use']] as [anchor, label] (anchor)}
				<li><a class="research-toc-link" href="#{anchor}">{label}</a></li>
			{/each}
		</ul>
	</nav>

	<div class="mt-10 space-y-12">
		<section aria-labelledby="research-papers" use:reveal={{ y: 16 }}>
			<h2 id="research-papers" class="research-heading">Papers</h2>
			<p class="research-intro">
				The technical papers, typeset in LaTeX. The sources live in the research repository.
			</p>
			<ul class="mt-4 grid gap-3">
				{#each PAPERS as paper (paper.slug)}
					{const meta = $derived(PAPER_CONTENT[paper.slug])}
					{const counts = $derived(
						meta
							? {
									insights: meta.parts.reduce((sum, part) => sum + part.insights.length, 0),
									references: paperReferences(paper.slug).length
								}
							: null
					)}
					<li>
						<a href="/research/{paper.slug}" class="research-paper-card group">
							<span class="flex items-start justify-between gap-4">
								<span class="min-w-0">
									<span class="research-paper-title block">{paper.title}</span>
									<span class="mt-1 block text-xs text-[var(--muted)]">
										{paper.kind} · {paper.date} · {paper.pages} pp. · PDF{#if counts}{' · '}{m.researchIndexMeta(
												counts
											)}{/if}
									</span>
								</span>
								<span class="research-paper-chevron" aria-hidden="true">
									<IconChevronRight class="size-4" />
								</span>
							</span>
							<span class="mt-2 block max-w-3xl text-sm leading-relaxed text-[var(--muted)]">
								{paper.summary}
							</span>
							<span class="mt-3 flex flex-wrap gap-1.5">
								{#each paper.tags.slice(0, 4) as tag (tag)}
									<span class="research-tag">{tag}</span>
								{/each}
								{#if paper.tags.length > 4}
									<span class="research-tag">+{paper.tags.length - 4}</span>
								{/if}
							</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>

		<section aria-labelledby="research-corpus" use:reveal={{ y: 16 }}>
			<h2 id="research-corpus" class="research-heading">Corpus at a glance</h2>
			<p class="research-intro">
				Live figures from the production database, sampled when the page loads.
			</p>
			{#await data.corpus}
				<p class="research-intro mt-3" aria-live="polite">{m.researchFiguresLoading()}</p>
			{:then corpus}
				{const figures = $derived(figuresOf(corpus))}
				{#if figures.length}
					<dl class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						{#each figures as figure (figure.label)}
							<div class="research-stat">
								<dd class="research-stat-value">{figure.value}</dd>
								<dt>
									<span class="research-stat-label">{figure.label}</span>
									<span class="research-stat-note">{figure.note}</span>
								</dt>
							</div>
						{/each}
					</dl>
				{:else}
					<p class="research-intro mt-3">The figures are unavailable right now.</p>
				{/if}
			{/await}
		</section>

		<section aria-labelledby="research-languages" use:reveal={{ y: 16 }}>
			<h2 id="research-languages" class="research-heading">Languages and countries</h2>
			<p class="research-intro">
				Every language and country the tracked sources are filed under: the full catalogue, not only
				the channels that dominate the war coverage. Only filed sources have a country, and a
				channel filed under several countries counts for each of them.
			</p>
			<div class="mt-4 grid gap-8 sm:grid-cols-2">
				<div class="min-w-0">
					<h3 class="research-subheading">Sources by language</h3>
					{#if languages.length}
						<ul class="research-composition">
							{#each languages as row (row.language)}
								<li>
									<span class="min-w-0">{row.name}</span>
									<span class="research-count"
										>{full(row.sources, locale)}<span class="sr-only">
											{m.researchSources()}</span
										></span
									>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="research-intro mt-2">Unavailable right now.</p>
					{/if}
				</div>
				<div class="min-w-0">
					<h3 class="research-subheading">Sources by country</h3>
					{#if regions.length}
						<ul class="research-composition">
							{#each regions as row (row.region)}
								<li>
									<span class="flex min-w-0 items-baseline gap-2">
										{#if row.flag}<span aria-hidden="true">{row.flag}</span>{/if}
										<span class="min-w-0">{row.name}</span>
									</span>
									<span class="research-count"
										>{full(row.sources, locale)}<span class="sr-only">
											{m.researchSources()}</span
										></span
									>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="research-intro mt-2">Unavailable right now.</p>
					{/if}
				</div>
			</div>
		</section>

		<section aria-labelledby="research-text" use:reveal={{ y: 16 }}>
			<h2 id="research-text" class="research-heading">Text: Newsmix</h2>
			<div class="research-prose">
				<p>
					Newsmix follows hundreds of public news channels around the clock and stores what they
					publish: the text, the media kind, views, reactions and forwards, the language, and the
					edits and deletions afterwards. Around that it keeps per-channel profiles (subscribers,
					creation date, invite links, how much a channel forwards rather than reports) and a
					citation graph built from every <code>t.me</code> mention one channel makes of another.
				</p>
				<p>
					A single Telegram channel is an anecdote; a fixed panel observed continuously for years is
					a longitudinal sample of a media ecosystem. Every post keeps its timestamp, channel and
					engagement numbers, so questions can be answered quantitatively rather than by reading
					examples:
				</p>
			</div>
			<dl class="research-dl">
				{#each textUses as item (item.term)}
					<div>
						<dt>{item.term}</dt>
						<dd>{item.text}</dd>
					</div>
				{/each}
			</dl>
		</section>

		<section aria-labelledby="research-media" use:reveal={{ y: 16 }}>
			<h2 id="research-media" class="research-heading">Media: viz</h2>
			<div class="research-prose">
				<p>
					viz embeds every collected picture and video into a vector space (CLIP), so media can be
					searched by an uploaded image or by a description in words. Each result carries its
					provenance: the earliest post we saw it in, the channel, the message id, and every later
					repost.
				</p>
				<p>
					For research this turns "where did this image come from?" into a repeatable measurement.
					Reverse media search is the standard first step in verifying a claim, and with the full
					set of matches the interesting quantities become visible:
				</p>
			</div>
			<dl class="research-dl">
				{#each mediaUses as item (item.term)}
					<div>
						<dt>{item.term}</dt>
						<dd>{item.text}</dd>
					</div>
				{/each}
			</dl>
		</section>

		<section aria-labelledby="research-chats" use:reveal={{ y: 16 }}>
			<h2 id="research-chats" class="research-heading">Chats: asking the corpus</h2>
			<div class="research-prose">
				<p>
					Collecting is half the work; the other half is interrogating the collection. Two small
					projects put a local language model in front of it, each for a different kind of access:
				</p>
			</div>
			<ul class="mt-4 divide-y divide-[var(--line)] border-y border-[var(--line)]">
				{#each bots as bot (bot.name)}
					<li class="py-4">
						<div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
							<a
								href={bot.href}
								class="research-paper-title"
								target="_blank"
								rel="noopener noreferrer">{bot.name}</a
							>
							<span class="text-xs text-[var(--muted)]">{bot.kind} · GitHub</span>
						</div>
						<p class="mt-1 max-w-3xl text-sm leading-relaxed text-[var(--muted)]">{bot.text}</p>
					</li>
				{/each}
			</ul>
			<div class="research-prose mt-4">
				<p>
					Together with the retrieval layer (<code>mn-rag</code>) they make the corpus
					conversational: a question is embedded, the closest passages are retrieved with their
					channel and date, and the model answers from those passages instead of its own memory.
					That is a research workflow in miniature, retrieve, ground, cite, and because the model
					runs locally, sensitive material never leaves the machine.
				</p>
				<p>
					The bot sees only what you send it, so it is the shared interface for a working group; the
					userbot sees what your account sees, so it is the private one for your own archive. Both
					speak the same local model, so a result can be reproduced from either side.
				</p>
			</div>
		</section>

		<section aria-labelledby="research-stack" use:reveal={{ y: 16 }}>
			<h2 id="research-stack" class="research-heading">How the layers fit</h2>
			<p class="research-intro">
				Each layer answers one kind of question, and every layer keeps its provenance.
			</p>
			<dl class="research-dl mt-4">
				{#each layers as layer (layer.name)}
					<div>
						<dt class="font-mono">{layer.name}</dt>
						<dd>{layer.what}</dd>
					</div>
				{/each}
			</dl>
		</section>

		<section aria-labelledby="research-use" use:reveal={{ y: 16 }}>
			<h2 id="research-use" class="research-heading">Collection and use</h2>
			<div class="research-prose">
				<p>
					The corpus is built exclusively from public Telegram channels, the same material anyone
					can read, and it is used to study how information spreads, not to identify who reads or
					sends it. There is no tracking of readers, no de-anonymisation of authors, and private
					chats are not part of the record.
				</p>
				<p>
					A result is only worth something if it can be checked, so the tooling keeps the chain
					intact: every derived number can be traced back to the message it came from, and the
					metrics are computed the same way for every channel.
				</p>
			</div>
		</section>
	</div>

	<SiteFooter />
</main>

<style>
	.research-toc-link {
		color: var(--muted);
		text-decoration: underline;
		text-decoration-color: transparent;
		text-underline-offset: 0.25em;
		transition:
			color 150ms ease,
			text-decoration-color 150ms ease;
	}
	.research-toc-link:hover {
		color: var(--strong);
		text-decoration-color: currentcolor;
	}
	.research-heading {
		scroll-margin-top: 5rem;
		font-size: 1.15rem;
		font-weight: 800;
		letter-spacing: -0.01em;
		color: var(--strong);
	}
	.research-intro {
		margin-top: 0.25rem;
		max-width: 46rem;
		font-size: 0.875rem;
		line-height: 1.6;
		color: var(--muted);
	}
	.research-paper-title {
		font-weight: 700;
		color: var(--strong);
		text-decoration: underline;
		text-decoration-color: transparent;
		text-underline-offset: 0.22em;
		transition:
			color 150ms ease,
			text-decoration-color 150ms ease;
	}
	a.research-paper-title:hover {
		color: var(--accent);
		text-decoration-color: currentcolor;
	}
	.research-hero-chip {
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0.3rem 0.7rem;
		font-size: 0.72rem;
		font-weight: 700;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	.research-paper-card {
		display: block;
		border-radius: 1rem;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 1.1rem;
		transition:
			border-color 180ms ease,
			transform 180ms ease,
			box-shadow 180ms ease;
	}
	.research-paper-card:hover {
		border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
		transform: translateY(-1px);
		box-shadow: 0 8px 24px -12px color-mix(in srgb, var(--bg) 50%, transparent);
	}
	.research-paper-card:hover .research-paper-title {
		color: var(--accent);
		text-decoration-color: currentcolor;
	}
	.research-paper-chevron {
		display: grid;
		flex-shrink: 0;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		color: var(--muted);
		transition:
			color 180ms ease,
			border-color 180ms ease,
			translate 180ms ease;
	}
	.research-paper-card:hover .research-paper-chevron {
		border-color: var(--accent);
		color: var(--accent);
		translate: 2px 0;
	}
	.research-tag {
		border-radius: 999px;
		border: 1px solid var(--line);
		padding: 0.1rem 0.5rem;
		font-size: 0.68rem;
		font-weight: 600;
		color: var(--muted);
	}
	.research-stat {
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: 0.15rem;
		border-radius: 0.9rem;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 0.75rem 0.9rem;
	}
	.research-stat dt {
		display: flex;
		min-width: 0;
		flex-direction: column;
	}
	.research-stat-label {
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.research-stat-note {
		font-size: 0.72rem;
		color: var(--muted);
		opacity: 0.85;
	}
	.research-stat-value {
		font-size: clamp(1.15rem, 3vw, 1.45rem);
		font-weight: 800;
		line-height: 1.15;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
		overflow-wrap: anywhere;
	}
	.research-subheading {
		font-size: 0.75rem;
		font-weight: 800;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.research-composition {
		margin-top: 0.5rem;
		border-top: 1px solid var(--line);
	}
	.research-composition li {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 1rem;
		border-bottom: 1px solid var(--line);
		padding: 0.32rem 0;
		font-size: 0.875rem;
		color: var(--ink);
	}
	.research-count {
		flex-shrink: 0;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.research-prose {
		margin-top: 0.75rem;
		max-width: 46rem;
		font-size: 0.95rem;
		line-height: 1.7;
		color: var(--muted);
	}
	.research-prose p + p {
		margin-top: 0.75rem;
	}
	.research-prose code {
		border-radius: 0.25rem;
		background: var(--bg-2);
		padding: 0 0.25rem;
		font-size: 0.8em;
	}
	.research-dl {
		margin-top: 1rem;
		max-width: 46rem;
		border-top: 1px solid var(--line);
	}
	.research-dl > div {
		display: grid;
		gap: 0.15rem 1.5rem;
		border-bottom: 1px solid var(--line);
		padding: 0.65rem 0;
	}
	.research-dl dt {
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
	}
	.research-dl dd {
		font-size: 0.9rem;
		line-height: 1.65;
		color: var(--muted);
	}
	@media (min-width: 40rem) {
		.research-dl > div {
			grid-template-columns: 13rem minmax(0, 1fr);
		}
	}
</style>
