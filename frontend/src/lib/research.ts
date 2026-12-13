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
		pages: 9,
		summary:
			'Framing markers in the MilitärNews posts, their drift over six years and the audience response in reactions and the MNChat group.',
		abstract:
			'This paper analyses the linguistic framing of the MilitärNews channel (@militaernews) and the response it receives: 25,509 posts from 2020 to 2026, of which 24,929 are German, matched against their view, reaction and forward counts, and 89,057 messages of the MNChat discussion group from a three-month window. We measure what a post opens with, which markers it carries (flags, emoji, quotations, attribution, hedging, calls to action, hashtags), how that style drifts over the years, and how each feature relates to the reaction and forward rates of the post. The group is analysed separately: its volume, its reply structure, its correlation with the channel posting rhythm, and the handful of posts that can be linked to a channel post with certainty. The paper is deliberately descriptive: the corpus shows what was highlighted and what the audience did, not why a single post worked.',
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
		title: 'How false news spreads',
		kind: 'Research paper',
		date: 'December 2026',
		pages: 14,
		summary:
			'Mechanisms and measurements from the corpora, with a casebook of traceable copy clusters from the Russia/Ukraine material.',
		abstract:
			'This paper looks at the spread of false and distorted news through Telegram channels, using the MilitärNews observation stack: Newsmix (continuous collection of public channels, with texts, engagement, edits and a citation graph), Viz (reverse media search and provenance) and the retrieval layer that lets agents query the corpus. We first separate the phenomena usually lumped together as "fake news", then describe the mechanisms that make spread measurable, and finally report what the corpus actually shows – verbatim copying across channels, its time scale, the near-absence of cross-citation between Russian- and Ukrainian-filed channels, media recycling, corrections and deletions – with the figures and their collection window stated. A deliberately sober conclusion: the corpus can show how claims move and who repeats whom, but it cannot by itself decide whether a claim is false; that still needs external verification.',
		tags: [
			'misinformation',
			'propagation',
			'citation networks',
			'media recycling',
			'corrections',
			'casebook',
			'lifecycle'
		]
	},
	{
		slug: 'zombie',
		file: 'zombie.pdf',
		title: 'Zombie audiences',
		kind: 'Research paper',
		date: 'December 2026',
		pages: 6,
		summary:
			'Subscriber counts vs realised reach across 637 active channels, plus a 90/9/1 test on the MNChat group.',
		abstract:
			'A subscriber count is a stock, not an audience. This paper measures how many of the people a Telegram news channel claims actually show up, using 885 tracked sources and 30 days of engagement readings: the median active channel reaches 9.6% of its subscribers per post within 24 hours, and a quarter reach under 5%. It then tests the 90/9/1 participation rule on the MNChat discussion group, where the top 1% of authors write 62.8% of all messages. A low view ratio alone does not prove a bought or dead audience, but it does prove that subscriber counts cannot be read as reach.',
		tags: [
			'audience measurement',
			'subscriber counts',
			'view ratio',
			'participation inequality',
			'90/9/1 rule',
			'engagement funnel'
		]
	},
	{
		slug: 'same-photo',
		file: 'samephoto.pdf',
		title: 'Same photo, different caption',
		kind: 'Research paper',
		date: 'December 2026',
		pages: 5,
		summary:
			'Image reuse and caption drift measured two ways: perceptual hashes in Viz and copy clusters in Newsmix.',
		abstract:
			'When a photograph spreads across Telegram channels, does its caption travel with it, or does each channel reframe the same image in its own words? The Viz media archive (1,577 perceptual hashes) contains not a single exact image shared by two channels, and its near-duplicate clusters are mostly within-channel reposts and meme templates. Newsmix copy clusters show the forwarded-news regime: in 1,284 clusters where at least two posts carry the image, 96.1% of later copies reproduce the first caption byte-for-byte. Genuine recaptioning exists but is the exception; media dropping and punctuation-level noise are far more common.',
		tags: [
			'image reuse',
			'perceptual hashing',
			'dHash',
			'caption drift',
			'media provenance',
			'memes'
		]
	},
	{
		slug: 'retrieval',
		file: 'retrieval.pdf',
		title: 'Retrieval over a war corpus',
		kind: 'Research paper',
		date: 'December 2026',
		pages: 5,
		summary:
			'BM25 and TF-IDF baselines for copy-finding over 146,531 posts, and what they imply for the embedding stack.',
		abstract:
			'Before paying for embeddings, it is worth asking what plain lexical methods already achieve on this corpus. We index 146,531 posts and evaluate BM25 and TF-IDF cosine on 300 copy clusters. Copy-finding turns out to be solved: with a full-text query both methods reach Recall@10 of 1.000, and BM25 degrades more gracefully under realistic query damage (MRR 0.89 vs 0.85 at 50% keywords). The evaluation is a silver standard over verbatim copies, so its message is about the bar dense retrieval must clear: embeddings must justify themselves on paraphrase, questions and cross-language matching, not on finding copies.',
		tags: ['information retrieval', 'BM25', 'TF-IDF', 'copy-finding', 'evaluation', 'multilingual']
	},
	{
		slug: 'blind-spots',
		file: 'blindspots.pdf',
		title: "The collector's blind spots",
		kind: 'Research paper',
		date: 'December 2026',
		pages: 5,
		summary:
			'An audit of the collection itself: catalogue vs wanted vs observed, incomplete backfills, unjoinable channels.',
		abstract:
			'Every other paper in this series reports measurements over the Newsmix collection; this one audits the collection itself. The catalogue holds 885 sources, but only 394 are currently wanted by the collector, 856 have posts ever, and 746 posted within 30 days. Around that core sit further blind spots: 227 of 854 backfills incomplete (3.6 million posts still missing), invite-only channels that cannot be joined at all, empty source-level language and category fields, and media sightings from just two channels. The reporting rule that follows: every number needs its denominator stated next to it.',
		tags: [
			'data collection',
			'corpus bias',
			'coverage audit',
			'backfill',
			'Telegram',
			'missing data'
		]
	},
	{
		slug: 'reliability',
		file: 'reliability.pdf',
		title: 'Does the reliability score predict anything?',
		kind: 'Research paper',
		date: 'December 2026',
		pages: 4,
		summary:
			'A calibration audit: the editorial rating is empty for all 885 sources, and the automated score tracks genre, not behaviour.',
		abstract:
			'Newsmix carries an editorial rating and an automated factuality score (1–5). The editorial columns are empty for all 885 sources. The automated score exists for 59 channels and shows no significant association with corroboration, sourcing, view ratio, engagement quality or edits and deletions. What it does track is institutional form: 50% of channels scored 4–5 are official, against 10% of channels scored 2–3, and the three scoring models disagree in distribution. The score currently predicts what kind of channel this is, not how its posts behave.',
		tags: [
			'reliability scoring',
			'factuality',
			'calibration',
			'measurement validity',
			'channel classification'
		]
	}
];

export const paperBySlug = (slug: string) => PAPERS.find((paper) => paper.slug === slug);
