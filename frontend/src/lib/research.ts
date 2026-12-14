/** The research papers: shared metadata for /research and its subpages. */

export interface Paper {
	slug: string;
	file: string;
	title: string;
	kind: string;
	date: string;
	pages: number;
	summary: string;
	abstract: string;
	tags: string[];
}

export const PAPERS: Paper[] = [
	{
		slug: 'newsmix',
		file: 'newsmix.pdf',
		title: 'Newsmix',
		kind: 'Technical paper',
		date: 'December 2026',
		pages: 9,
		summary:
			'Continuous observation of Telegram news channels: acquisition, data model, metrics, interfaces and data quality.',
		abstract:
			'Newsmix is the news-collection and analysis system behind MilitärNews. It follows public Telegram news channels around the clock, stores what they publish together with engagement figures, tracks corrections and deletions, profiles the channels themselves and derives a citation graph from the links they make to one another. This paper describes the system as it is built and operated: the acquisition pipeline, the database schema, the derived metrics and signals, the web and programmable interfaces, and the lessons from auditing a production deployment with hundreds of tracked channels. It is a systems description, not a study of any particular conflict: the emphasis is on what the data can support, and on where it is still thin.',
		tags: [
			'Telegram collection',
			'data model',
			'citation graph',
			'engagement metrics',
			'data quality',
			'MCP tools'
		]
	},
	{
		slug: 'viz',
		file: 'viz.pdf',
		title: 'Viz',
		kind: 'Technical paper',
		date: 'October 2026',
		pages: 7,
		summary:
			'Reverse media search and provenance tracking: CLIP embeddings, Qdrant, ingest, search API and the details sheet.',
		abstract:
			'Viz answers a simple question at scale: where did this picture show up first? It embeds the media of Telegram channels with CLIP, stores the vectors in Qdrant, and lets an editor search by uploading an image or by describing it in words. Every hit carries its provenance – the earliest post it was seen in, the channel, the message id, and the later reposts – and links back to the original message. This paper describes the architecture of the system (Telegram ingest, embedding, vector storage, search API, and the SvelteKit interface), the data model behind a hit, and the practical limits of provenance by similarity search.',
		tags: [
			'CLIP embeddings',
			'image provenance',
			'reverse image search',
			'deduplication',
			'vector search',
			'media forensics'
		]
	},
	{
		slug: 'mnchat',
		file: 'mnchat.pdf',
		title: 'MNChat',
		kind: 'Technical paper',
		date: 'December 2026',
		pages: 12,
		summary:
			'The two chat clients, persona mode, the exam that scores it and the mn-rag knowledge base that grounds it.',
		abstract:
			"MNChat is the language-model layer of the MilitärNews toolchain. It consists of two Telegram clients – ptb-llm-chat, a Bot API bot, and tg-llm-chat, a userbot – and of mn-rag, the knowledge base that grounds their answers in the collected news texts and in documents. The clients stream their replies, proofread them with a second model, rotate through a chain of model backends, and can answer as a member of the MNChat group by imitating that person's archived messages. Around the bot sits an evaluation toolchain: a 170-question political questionnaire that scores a persona against the user's own answers, a model ranking that measures how faithfully a model plays a persona, and chart exports for both. This paper describes how the clients handle conversations, memory, images and personas; how the retrieval layer chunks, embeds, stores and searches texts; how the exam scores and what its mock run demonstrates; and how the pieces are deployed so that the embeddings stay on the local machines while only the chat completions leave through an API provider.",
		tags: [
			'retrieval-augmented generation',
			'persona imitation',
			'model ranking',
			'exam scoring',
			'embeddings',
			'local inference',
			'prompt safety'
		]
	},
	{
		slug: 'framing',
		file: 'framing.pdf',
		title: 'What a news channel highlights',
		kind: 'Research paper',
		date: 'December 2026',
		pages: 10,
		summary:
			'Framing markers in the MilitärNews posts, their drift over six years, the audience response – and framing by filed bias camp across the whole corpus.',
		abstract:
			'This paper analyses the linguistic framing of the MilitärNews channel (@militaernews) and the response it receives: 25,509 posts from 2020 to 2026, of which 24,929 are German, matched against their view, reaction and forward counts, and 89,057 messages of the MNChat discussion group from a three-month window. We measure what a post opens with, which markers it carries (flags, emoji, quotations, attribution, hedging, calls to action, hashtags), how that style drifts over the years, and how each feature relates to the reaction and forward rates of the post. The group is analysed separately: its volume, its reply structure, its correlation with the channel posting rhythm, and the handful of posts that can be linked to a channel post with certainty. A corpus-wide section then compares the camps the sources are filed under (bias codes UA, RU and others; only 79 of 885 sources carry a filing): UA-filed posts are the shortest and most emoji-, flag- and link-bearing, RU-filed posts the emoji-poorest, while the flagship channel itself is unfiled. The paper is deliberately descriptive: the corpus shows what was highlighted and what the audience did, not why a single post worked.',
		tags: [
			'news framing',
			'corpus linguistics',
			'style drift',
			'engagement',
			'MNChat audience',
			'Telegram'
		]
	},
	{
		slug: 'fakenews',
		file: 'fakenews.pdf',
		title: 'Verifying the claim',
		kind: 'Research paper',
		date: 'December 2026',
		pages: 20,
		summary:
			'How false news spreads through Telegram channels – mechanisms and measurements, a casebook of traceable copy clusters, the picture trail, and a calibration audit of the reliability score.',
		abstract:
			'This paper looks at the spread of false and distorted news through Telegram channels, using the MilitärNews observation stack: Newsmix (continuous collection of public channels, with texts, engagement, edits and a citation graph), Viz (reverse media search and provenance) and the retrieval layer that lets agents query the corpus. It separates the phenomena usually lumped together as "fake news", describes the mechanisms that make spread measurable, and reports what the corpus actually shows – verbatim copying across channels, its time scale, the near-absence of cross-citation between Russian- and Ukrainian-filed channels, corrections and deletions – with the figures and their collection window stated. Two measurement studies extend the picture. Following the matter of a claim, the paper tracks its images: exact images do not cross channels in the Viz hash archive, near-duplicate hashes at loose thresholds group template relatives rather than copies, and in Newsmix copy clusters captions travel verbatim (96.1% byte-identical) while media are shed instead of captions rewritten. Auditing the judge, it finds the corpus\'s automated factuality score predicts institutional form – official status, category, the scoring model – but no measured reliability behaviour, and the editorial rating columns are empty for all 885 sources. The sober conclusion throughout: the corpus can show how claims move, who repeats whom and what kind of channel presents itself, but it cannot by itself decide whether a claim is false; that still needs external verification.',
		tags: [
			'misinformation',
			'propagation',
			'citation networks',
			'media recycling',
			'corrections',
			'casebook',
			'lifecycle',
			'image provenance',
			'perceptual hashing',
			'caption drift',
			'reliability scoring',
			'calibration'
		]
	},
	{
		slug: 'audience',
		file: 'audience.pdf',
		title: "The audience that isn't there",
		kind: 'Research paper',
		date: 'December 2026',
		pages: 10,
		summary:
			"Subscriber counts vs realised reach (including by filed bias camp), the 90/9/1 participation test in MNChat, and an audit of the collector's own coverage.",
		abstract:
			'A subscriber count is a stock, not an audience – and a catalogue count is a stock, not a collection. This paper puts claimed numbers next to observed ones for the Newsmix corpus. Among 637 active channels, the median post reaches 9.6% of the subscriber count within 24 hours, and a quarter of active channels reach under 5%. Per 1,000 views the typical post earns about 17 reactions and 3 forwards. Inside the MNChat discussion group, the top 1% of authors write 62.8% of all messages and the bottom 90% write 6.9% – participation inequality far steeper than the 90/9/1 rule suggests. The collection itself shows the same pattern: of 885 catalogued sources only 394 are currently wanted and 746 posted within 30 days; 213 of 854 backfills were still incomplete on the morning of 14 December, holding 55.0% of recorded backfill posts; invite-only channels are invisible by construction; and image coverage extends to two channels. The reporting rule that spans both halves: every claimed number needs its observed denominator stated next to it.',
		tags: [
			'audience measurement',
			'subscriber counts',
			'view ratio',
			'participation inequality',
			'90/9/1 rule',
			'corpus bias',
			'coverage audit',
			'backfill',
			'missing data'
		]
	},
	{
		slug: 'retrieval',
		file: 'retrieval.pdf',
		title: 'Retrieval over a war corpus',
		kind: 'Research paper',
		date: 'December 2026',
		pages: 6,
		summary:
			'BM25 and TF-IDF baselines for copy-finding over 146,531 posts – recall at depth, failure distribution and cost – and what they imply for the embedding stack.',
		abstract:
			'Before paying for embeddings, it is worth asking what plain lexical methods already achieve on this corpus. We index 146,531 posts and evaluate BM25 and TF-IDF cosine on 300 copy clusters. Copy-finding turns out to be solved: with a full-text query both methods reach Recall@10 of 1.000, and BM25 degrades more gracefully under realistic query damage (MRR 0.89 vs 0.85 at 50% keywords). The failures are concentrated in a few hard queries – the median query is retrieved perfectly under every variant – and the whole evaluation, index plus 3,000 queries, took 119.2 seconds. The evaluation is a silver standard over verbatim copies, so its message is about the bar dense retrieval must clear: embeddings must justify themselves on paraphrase, questions and cross-language matching, not on finding copies.',
		tags: ['information retrieval', 'BM25', 'TF-IDF', 'copy-finding', 'evaluation', 'multilingual']
	}
];

/** Papers merged into longer ones in December 2026: old slug -> current slug (permanent redirect). */
export const PAPER_REDIRECTS: Record<string, string> = {
	zombie: 'audience',
	'blind-spots': 'audience',
	'same-photo': 'fakenews',
	reliability: 'fakenews'
};

export const paperBySlug = (slug: string) => PAPERS.find((paper) => paper.slug === slug);
