<script lang="ts">
	/** Why the MilitärNews corpus exists: what Newsmix and viz make measurable,
	 *  and where the local-LLM chat interfaces come in. */
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconNewspaper from '~icons/lucide/newspaper';
	import IconScanSearch from '~icons/lucide/scan-search';
	import IconMessagesSquare from '~icons/lucide/messages-square';
	import IconBot from '~icons/lucide/bot';
	import IconUserRound from '~icons/lucide/user-round';
	import IconShieldCheck from '~icons/lucide/shield-check';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { PAPERS } from '#lib/research.js';
	import { reveal } from '#lib/reveal.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const locale = $derived(localeState.value);
	const corpus = $derived(data.corpus);
	const mediaPoints = $derived(data.media.reduce((sum, row) => sum + row.points, 0));
	const year = (epoch: number) => new Date(epoch * 1000).getUTCFullYear();
	const figures = $derived(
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
						note: 'searchable by image or by words'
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
			: []
	);

	const bots = [
		{
			name: 'ptb-llm-chat',
			kind: 'Bot API bot',
			icon: IconBot,
			href: 'https://github.com/militaernews/ptb-llm-chat',
			text: 'Runs as a normal Telegram bot, so it works in a private chat, a group or a topic and everyone with access can talk to the same model. The bot holds no user session - it only sees what you send it - which makes it the shared, auditable interface for a team.'
		},
		{
			name: 'tg-llm-chat',
			kind: 'Userbot',
			icon: IconUserRound,
			href: 'https://github.com/militaernews/tg-llm-chat',
			text: 'Runs on your own Telegram account through a user session, so it can read what your account can read: forwards, saved messages, channel history. That makes it the personal research tool - you point it at material you already have access to and it answers without a copy ever leaving your machine.'
		}
	];

	const layers = [
		{
			name: 'Newsmix',
			what: 'Texts, engagement, edits and deletions from hundreds of Telegram news channels, with source profiles and a citation graph.',
			role: 'The textual record'
		},
		{
			name: 'viz',
			what: 'Every picture and video embedded with CLIP, searchable by image or by words, with the earliest known post and all reposts.',
			role: 'The visual record'
		},
		{
			name: 'mn-rag',
			what: 'Chunks the texts, embeds them with a local model and answers similarity search over a vector store.',
			role: 'The retrieval layer'
		},
		{
			name: 'LLM chats',
			what: 'ptb-llm-chat and tg-llm-chat put a local model in front of that retrieval, inside Telegram.',
			role: 'The question layer'
		}
	];
</script>

<main class="mx-auto w-full max-w-5xl min-w-0 px-4 pt-10 pb-16 sm:px-6">
	<header use:reveal={{ y: 18 }}>
		<p class="research-eyebrow">MilitärNews Research · Research note</p>
		<h1 class="editorial-title mt-2 text-3xl font-extrabold text-[var(--strong)] sm:text-4xl">
			{m.researchTitle()}
		</h1>
		<div class="research-abstract mt-5 max-w-3xl">
			<p class="text-base leading-relaxed text-[var(--muted)] sm:text-lg">
				MilitärNews is not only a news site. Under it sits a long-running observation of public
				Telegram channels - their texts, their pictures, their numbers, their citations - and the
				tools we build are also instruments for studying how information moves. This page describes
				what that corpus makes measurable, and how the pieces fit together.
			</p>
			<ul class="mt-3 flex flex-wrap items-center gap-1.5 text-xs" aria-label="Keywords">
				<li class="font-bold tracking-wider text-[var(--muted)] uppercase">Keywords</li>
				{#each ['Telegram', 'OSINT', 'media provenance', 'citation networks', 'misinformation'] as word (word)}
					<li class="research-tag">{word}</li>
				{/each}
			</ul>
		</div>
	</header>

	<nav class="research-toc mt-6" aria-label="On this page">
		{#each [['research-papers', 'Papers'], ['research-corpus', 'Corpus'], ['research-newsmix', 'Newsmix'], ['research-viz', 'viz'], ['research-llm', 'LLM chats'], ['research-stack', 'Layers'], ['research-ethics', 'Ground rules']] as [anchor, label] (anchor)}
			<a href="#{anchor}">{label}</a>
		{/each}
	</nav>

	<div class="mt-8 space-y-10">
		<section aria-labelledby="research-papers" use:reveal={{ y: 16 }}>
			<h2 id="research-papers" class="research-heading">Papers</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">
				The technical papers, typeset in LaTeX; the sources live in the research repository.
			</p>
			<ul class="mt-4 grid gap-3 sm:grid-cols-2">
				{#each PAPERS as paper (paper.slug)}
					<li>
						<a href="/research/{paper.slug}" class="research-paper group">
							<span class="flex items-start justify-between gap-2">
								<span class="font-display font-bold text-[var(--strong)]">{paper.title}</span>
								<span class="research-paper-meta">{paper.pages} pp.</span>
							</span>
							<span
								class="mt-0.5 text-[0.7rem] font-semibold tracking-wide text-[var(--muted)] uppercase"
							>
								{paper.kind} · {paper.date}
							</span>
							<span class="mt-1 flex-1 text-xs leading-relaxed text-[var(--muted)]"
								>{paper.summary}</span
							>
							<span class="mt-2 flex flex-wrap gap-1">
								{#each paper.tags.slice(0, 3) as tag (tag)}
									<span class="research-tag">{tag}</span>
								{/each}
							</span>
							<IconChevronRight
								class="absolute top-1/2 right-3 size-5 -translate-y-1/2 text-[var(--accent)] transition-transform duration-200 group-hover:translate-x-0.5"
								aria-hidden="true"
							/>
						</a>
					</li>
				{/each}
			</ul>
		</section>
		<section aria-labelledby="research-corpus" use:reveal={{ y: 16 }}>
			<h2 id="research-corpus" class="research-heading">Corpus at a glance</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">
				Live figures from the production database, sampled at page load.
			</p>
			<div class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
				{#each figures as figure (figure.label)}
					<div class="research-figure">
						<span class="research-figure-value">{figure.value}</span>
						<span class="research-figure-label">{figure.label}</span>
						<span class="research-figure-note">{figure.note}</span>
					</div>
				{/each}
			</div>
		</section>
		<section aria-labelledby="research-newsmix" use:reveal={{ y: 16 }}>
			<h2 id="research-newsmix" class="research-heading">
				<span class="research-heading-icon"
					><IconNewspaper class="size-5" aria-hidden="true" /></span
				>Newsmix: the textual record
			</h2>
			<div class="mt-3 space-y-3 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
				<p>
					Newsmix follows hundreds of public news channels around the clock and stores what they
					publish: the text, the media kind, views, reactions and forwards, the language, and the
					edits and deletions afterwards. Around that it keeps per-channel profiles - subscribers,
					creation date, invite links, how much a channel forwards rather than reports - and a
					citation graph built from every <span class="font-mono text-xs">t.me</span> mention one channel
					makes of another.
				</p>
				<p>
					That combination is what makes it scientifically useful. A single Telegram channel is an
					anecdote; a fixed panel of channels observed continuously for years is a
					<strong class="text-[var(--strong)]">longitudinal sample of a media ecosystem</strong>.
					Because every post keeps its timestamp, channel and engagement numbers, questions can be
					answered quantitatively rather than by reading examples:
				</p>
				<ul class="research-list">
					<li>
						<strong class="text-[var(--strong)]">Propagation and citation.</strong> Who cites whom, how
						fast a claim travels from channel to channel, and which sources act as hubs. The citation
						graph is directed and weighted, so it supports the usual network measures - in- and out-degree,
						centrality, communities.
					</li>
					<li>
						<strong class="text-[var(--strong)]">Cross-lingual framing.</strong> The same event reported
						in German, English, Russian and Ukrainian by channels in different countries can be compared
						word by word, since every text keeps its language.
					</li>
					<li>
						<strong class="text-[var(--strong)]">Attention and reach.</strong> Engagement rate per post
						and per subscriber (ERR, with a 24-hour variant), forward share and view curves describe how
						much a message actually landed, independent of how loud it was.
					</li>
					<li>
						<strong class="text-[var(--strong)]">Corrections and deletion.</strong> Edits and deletions
						are stored with the preserved original text, so the record can show what was changed or withdrawn
						- a rare and valuable thing in media research.
					</li>
					<li>
						<strong class="text-[var(--strong)]">Training data.</strong> Millions of parallel texts in
						several languages feed translation, classification and summarisation experiments, and the
						per-channel analysis (category, official status, factuality notes) gives them labels.
					</li>
				</ul>
			</div>
		</section>
		<section aria-labelledby="research-viz" use:reveal={{ y: 16 }}>
			<h2 id="research-viz" class="research-heading">
				<span class="research-heading-icon"
					><IconScanSearch class="size-5" aria-hidden="true" /></span
				>viz: the visual record
			</h2>
			<div class="mt-3 space-y-3 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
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
				<ul class="research-list">
					<li>
						<strong class="text-[var(--strong)]">Origin and spread of a picture.</strong> The earliest
						known post is the origin estimate; the reposts ordered by time are the diffusion trace of
						one visual item across channels and languages.
					</li>
					<li>
						<strong class="text-[var(--strong)]">Reuse and manipulation.</strong> Items that reappear
						weeks later, or in a completely different context, are exactly the cases where a picture gets
						recycled for a new story.
					</li>
					<li>
						<strong class="text-[var(--strong)]">Deduplication.</strong> Near-duplicates across channels
						can be collapsed into one item, which is both a cleaner corpus and the basis for studies of
						meme families.
					</li>
					<li>
						<strong class="text-[var(--strong)]">Multimodal retrieval benchmarks.</strong> A large, real,
						multilingual image-text pair set with timestamps is exactly what cross-modal retrieval research
						keeps asking for.
					</li>
				</ul>
			</div>
		</section>
		<section aria-labelledby="research-llm" use:reveal={{ y: 16 }}>
			<h2 id="research-llm" class="research-heading">
				<span class="research-heading-icon"
					><IconMessagesSquare class="size-5" aria-hidden="true" /></span
				>The LLM chats: asking the corpus
			</h2>
			<p class="mt-3 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
				Collecting is half the work; the other half is interrogating the collection. Two small
				projects put a <strong class="text-[var(--strong)]">local</strong> language model in front of
				it, each for a different kind of access:
			</p>
			<ul class="mt-4 grid gap-3 sm:grid-cols-2">
				{#each bots as bot (bot.name)}
					{@const Icon = bot.icon}
					<li>
						<a
							class="tg-panel group relative flex h-full flex-col p-4 pr-10"
							href={bot.href}
							target="_blank"
							rel="noopener noreferrer"
						>
							<span class="flex items-center gap-2">
								<span class="flex size-9 items-center justify-center rounded-full bg-[var(--bg-2)]">
									<Icon class="size-4.5 text-[var(--accent)]" aria-hidden="true" />
								</span>
								<span class="min-w-0">
									<span class="block truncate font-bold text-[var(--strong)]">{bot.name}</span>
									<span
										class="block text-[0.7rem] font-semibold tracking-wide text-[var(--accent)] uppercase"
									>
										{bot.kind}
									</span>
								</span>
							</span>
							<span class="mt-2 flex-1 text-xs leading-relaxed text-[var(--muted)]">{bot.text}</span
							>
							<IconChevronRight
								class="absolute top-1/2 right-3 size-5 -translate-y-1/2 text-[var(--accent)] transition-transform duration-200 group-hover:translate-x-0.5"
								aria-hidden="true"
							/>
						</a>
					</li>
				{/each}
			</ul>
			<div class="mt-4 space-y-3 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
				<p>
					Together with the retrieval layer (<code class="rounded bg-[var(--bg-2)] px-1 text-xs"
						>mn-rag</code
					>), they make the corpus conversational: a question is embedded, the closest passages are
					retrieved with their channel and date, and the model answers grounded in those passages
					instead of its own memory. That is a research workflow in miniature -
					<strong class="text-[var(--strong)]">retrieve, ground, cite</strong> - and because the model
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
			<p class="mt-1 text-sm text-[var(--muted)]">
				Each layer answers one kind of question, and every layer keeps its provenance.
			</p>
			<ol class="mt-4 overflow-hidden rounded-2xl border border-[var(--line)]">
				{#each layers as layer, i (layer.name)}
					<li
						class="flex flex-col gap-1 border-[var(--line)] px-4 py-3 sm:flex-row sm:items-center sm:gap-4 {i >
						0
							? 'border-t'
							: ''}"
					>
						<span class="w-36 shrink-0 font-mono text-sm font-bold text-[var(--strong)]"
							>{layer.name}</span
						>
						<span class="min-w-0 flex-1 text-sm text-[var(--muted)]">{layer.what}</span>
						<span
							class="badge shrink-0 badge-sm border-[var(--line)] bg-[var(--bg-2)] text-[var(--muted)]"
							>{layer.role}</span
						>
					</li>
				{/each}
			</ol>
		</section>
		<section aria-labelledby="research-ethics" use:reveal={{ y: 16 }}>
			<h2 id="research-ethics" class="research-heading">
				<span class="research-heading-icon"
					><IconShieldCheck class="size-5" aria-hidden="true" /></span
				>Ground rules
			</h2>
			<div class="mt-3 space-y-3 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
				<p>
					The corpus is built exclusively from public Telegram channels - the same material anyone
					can read - and it is used to study how information spreads, not to identify who reads or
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
	.research-eyebrow {
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.research-abstract {
		border-left: 3px solid var(--accent);
		padding-left: 1rem;
	}
	.research-tag {
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0.1rem 0.55rem;
		font-weight: 600;
		color: var(--muted);
	}
	.research-toc {
		display: flex;
		gap: 0.35rem;
		overflow-x: auto;
		border-bottom: 1px solid var(--line);
		padding-bottom: 0.6rem;
		scrollbar-width: none;
	}
	.research-toc::-webkit-scrollbar {
		display: none;
	}
	.research-toc a {
		flex-shrink: 0;
		border-radius: 999px;
		border: 1px solid var(--line);
		padding: 0.25rem 0.7rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			border-color 150ms ease,
			color 150ms ease;
	}
	.research-toc a:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.research-heading {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		scroll-margin-top: 5rem;
		font-size: 1.35rem;
		font-weight: 800;
		color: var(--strong);
	}
	.research-heading-icon {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 0.6rem;
		background: color-mix(in srgb, var(--accent) 12%, transparent);
		color: var(--accent);
	}
	.research-paper {
		position: relative;
		display: flex;
		height: 100%;
		flex-direction: column;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1rem 2.5rem 1rem 1rem;
		transition:
			border-color 150ms ease,
			transform 150ms ease,
			box-shadow 150ms ease;
	}
	.research-paper:hover {
		transform: translateY(-2px);
		border-color: var(--accent);
		box-shadow: 0 10px 24px -18px rgb(0 0 0 / 0.5);
	}
	.research-paper-meta {
		flex-shrink: 0;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0 0.45rem;
		font-size: 0.65rem;
		font-weight: 700;
		color: var(--muted);
	}
	.research-figure {
		display: flex;
		flex-direction: column;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: var(--card);
		padding: 0.7rem 0.8rem;
	}
	.research-figure-value {
		font-size: 1.35rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.research-figure-label {
		font-size: 0.7rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.research-figure-note {
		margin-top: 0.1rem;
		font-size: 0.7rem;
		color: var(--muted);
	}
	.research-list {
		list-style: disc;
		padding-left: 1.25rem;
	}
	.research-list li + li {
		margin-top: 0.375rem;
	}
	@media (prefers-reduced-motion: reduce) {
		.research-paper,
		.research-toc a {
			transition: none;
		}
		.research-paper:hover {
			transform: none;
		}
	}
</style>
