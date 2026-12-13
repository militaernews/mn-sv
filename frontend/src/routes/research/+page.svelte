<script lang="ts">
	/** Why the MilitärNews corpus exists: what Newsmix and viz make measurable,
	 *  and where the local-LLM chat interfaces come in. */
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconNewspaper from '~icons/lucide/newspaper';
	import IconScanSearch from '~icons/lucide/scan-search';
	import IconMessagesSquare from '~icons/lucide/messages-square';
	import IconBot from '~icons/lucide/bot';
	import IconUserRound from '~icons/lucide/user-round';
	import IconShieldCheck from '~icons/lucide/shield-check';
	import IconDownload from '~icons/lucide/download';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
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

	// Compiled with tectonic from the sources in the research repository.
	const PAPERS = [
		{
			file: 'newsmix.pdf',
			title: 'Newsmix',
			date: 'December 2026',
			pages: 9,
			text: 'Continuous observation of Telegram news channels: acquisition, data model, metrics, interfaces and data quality.'
		},
		{
			file: 'viz.pdf',
			title: 'Viz',
			date: 'October 2026',
			pages: 7,
			text: 'Reverse media search and provenance tracking: CLIP embeddings, Qdrant, ingest, search API and the details sheet.'
		},
		{
			file: 'mnchat.pdf',
			title: 'MNChat',
			date: 'September 2026',
			pages: 7,
			text: 'The two chat clients - Bot API bot and userbot - and the mn-rag knowledge base that grounds them.'
		},
		{
			file: 'fakenews.pdf',
			title: 'How false news spreads',
			date: 'December 2026',
			pages: 14,
			text: 'Mechanisms and measurements from the corpora, with a casebook of traceable copy clusters from the Russia/Ukraine material.'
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

<SeoHead
	title="{m.researchTitle()} · MilitärNews"
	description={m.researchText()}
	path="/research"
/>

<main class="mx-auto w-full max-w-4xl min-w-0 px-4 pt-10 pb-16 sm:px-6">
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
			<p class="research-keywords mt-3">
				<span>Keywords</span>
				Telegram · OSINT · media provenance · citation networks · misinformation
			</p>
		</div>
	</header>

	{#if figures.length}
		<section class="mt-10" aria-labelledby="research-corpus" use:reveal={{ y: 16 }}>
			<h2 id="research-corpus" class="research-heading">1 · Corpus at a glance</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">
				Live figures from the production database, sampled at page load.
			</p>
			<div class="mt-4 overflow-x-auto rounded-xl border border-[var(--line)]">
				<table class="research-table">
					<thead>
						<tr>
							<th scope="col">Quantity</th>
							<th scope="col">Value</th>
							<th scope="col">Note</th>
						</tr>
					</thead>
					<tbody>
						{#each figures as figure (figure.label)}
							<tr>
								<th scope="row">{figure.label}</th>
								<td class="font-bold text-[var(--strong)] tabular-nums">{figure.value}</td>
								<td>{figure.note}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	{/if}

	<section class="mt-10" aria-labelledby="research-papers" use:reveal={{ y: 16 }}>
		<h2 id="research-papers" class="research-heading">2 · Papers</h2>
		<p class="mt-1 text-sm text-[var(--muted)]">
			Four technical papers, typeset in LaTeX; the sources live in the research repository.
		</p>
		<ol class="mt-4 grid gap-3 sm:grid-cols-2">
			{#each PAPERS as paper, index (paper.file)}
				<li class="tg-panel flex flex-col p-4">
					<div class="flex items-start justify-between gap-2">
						<h3 class="font-bold text-[var(--strong)]">
							<span class="mr-1.5 font-mono text-xs text-[var(--accent)]">[P{index + 1}]</span>
							{paper.title}
						</h3>
						<span
							class="badge shrink-0 badge-sm border-[var(--line)] bg-[var(--bg-2)] text-[var(--muted)]"
							>{paper.pages} pp.</span
						>
					</div>
					<p class="mt-0.5 font-mono text-[0.7rem] text-[var(--muted)]">
						{paper.date} · latex/{paper.file.replace('.pdf', '.tex')}
					</p>
					<p class="mt-1 flex-1 text-xs leading-relaxed text-[var(--muted)]">{paper.text}</p>
					<a
						class="btn mt-3 w-fit btn-sm btn-primary gap-1.5"
						href="/research/{paper.file}"
						download
					>
						<IconDownload class="size-3.5" aria-hidden="true" />
						PDF
					</a>
				</li>
			{/each}
		</ol>
	</section>

	<section class="mt-10" aria-labelledby="research-newsmix" use:reveal={{ y: 16 }}>
		<h2 id="research-newsmix" class="research-heading">
			<span class="research-heading-icon"><IconNewspaper class="size-5" aria-hidden="true" /></span
			>3.1 · Newsmix: the textual record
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
					fast a claim travels from channel to channel, and which sources act as hubs. The citation graph
					is directed and weighted, so it supports the usual network measures - in- and out-degree, centrality,
					communities.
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
					<strong class="text-[var(--strong)]">Training data.</strong> Millions of parallel texts in several
					languages feed translation, classification and summarisation experiments, and the per-channel
					analysis (category, official status, factuality notes) gives them labels.
				</li>
			</ul>
		</div>
	</section>

	<section class="mt-10" aria-labelledby="research-viz" use:reveal={{ y: 16 }}>
		<h2 id="research-viz" class="research-heading">
			<span class="research-heading-icon"><IconScanSearch class="size-5" aria-hidden="true" /></span
			>3.2 · viz: the visual record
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
				Reverse media search is the standard first step in verifying a claim, and with the full set
				of matches the interesting quantities become visible:
			</p>
			<ul class="research-list">
				<li>
					<strong class="text-[var(--strong)]">Origin and spread of a picture.</strong> The earliest known
					post is the origin estimate; the reposts ordered by time are the diffusion trace of one visual
					item across channels and languages.
				</li>
				<li>
					<strong class="text-[var(--strong)]">Reuse and manipulation.</strong> Items that reappear weeks
					later, or in a completely different context, are exactly the cases where a picture gets recycled
					for a new story.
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

	<section class="mt-10" aria-labelledby="research-llm" use:reveal={{ y: 16 }}>
		<h2 id="research-llm" class="research-heading">
			<span class="research-heading-icon"
				><IconMessagesSquare class="size-5" aria-hidden="true" /></span
			>3.3 · The LLM chats: asking the corpus
		</h2>
		<p class="mt-3 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
			Collecting is half the work; the other half is interrogating the collection. Two small
			projects put a <strong class="text-[var(--strong)]">local</strong> language model in front of it,
			each for a different kind of access:
		</p>
		<ul class="mt-4 grid gap-3 sm:grid-cols-2">
			{#each bots as bot (bot.name)}
				{@const Icon = bot.icon}
				<li class="tg-panel flex flex-col p-4">
					<div class="flex items-center gap-2">
						<span class="flex size-9 items-center justify-center rounded-full bg-[var(--bg-2)]">
							<Icon class="size-4.5 text-[var(--accent)]" aria-hidden="true" />
						</span>
						<div class="min-w-0">
							<p class="truncate font-bold text-[var(--strong)]">{bot.name}</p>
							<p class="text-[0.7rem] font-semibold tracking-wide text-[var(--accent)] uppercase">
								{bot.kind}
							</p>
						</div>
					</div>
					<p class="mt-2 flex-1 text-xs leading-relaxed text-[var(--muted)]">{bot.text}</p>
					<a
						class="mt-3 inline-flex w-fit items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
						href={bot.href}
						target="_blank"
						rel="noopener noreferrer"
					>
						GitHub <IconArrowRight class="size-3" aria-hidden="true" />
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
				<strong class="text-[var(--strong)]">retrieve, ground, cite</strong> - and because the model runs
				locally, sensitive material never leaves the machine.
			</p>
			<p>
				The bot sees only what you send it, so it is the shared interface for a working group; the
				userbot sees what your account sees, so it is the private one for your own archive. Both
				speak the same local model, so a result can be reproduced from either side.
			</p>
		</div>
	</section>

	<section class="mt-10" aria-labelledby="research-stack" use:reveal={{ y: 16 }}>
		<h2 id="research-stack" class="research-heading">4 · How the layers fit</h2>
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

	<section class="mt-10" aria-labelledby="research-ethics" use:reveal={{ y: 16 }}>
		<h2 id="research-ethics" class="research-heading">
			<span class="research-heading-icon"
				><IconShieldCheck class="size-5" aria-hidden="true" /></span
			>5 · Ground rules
		</h2>
		<div class="mt-3 space-y-3 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
			<p>
				The corpus is built exclusively from public Telegram channels - the same material anyone can
				read - and it is used to study how information spreads, not to identify who reads or sends
				it. There is no tracking of readers, no de-anonymisation of authors, and private chats are
				not part of the record.
			</p>
			<p>
				A result is only worth something if it can be checked, so the tooling keeps the chain
				intact: every derived number can be traced back to the message it came from, and the metrics
				are computed the same way for every channel.
			</p>
		</div>
	</section>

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
	.research-keywords {
		font-size: 0.8rem;
		color: var(--muted);
	}
	.research-keywords span {
		margin-right: 0.5rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--strong);
	}
	.research-heading {
		display: flex;
		align-items: center;
		gap: 0.5rem;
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
	.research-table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.85rem;
	}
	.research-table th,
	.research-table td {
		border-bottom: 1px solid var(--line);
		padding: 0.5rem 0.75rem;
		text-align: left;
		vertical-align: top;
	}
	.research-table tbody tr:last-child th,
	.research-table tbody tr:last-child td {
		border-bottom: none;
	}
	.research-table thead th {
		background: var(--bg-2);
		font-size: 0.65rem;
		font-weight: 800;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.research-table tbody th {
		font-weight: 600;
		color: var(--muted);
	}
	.research-table td {
		color: var(--muted);
	}
	.research-list {
		list-style: disc;
		padding-left: 1.25rem;
	}
	.research-list li + li {
		margin-top: 0.375rem;
	}
</style>
