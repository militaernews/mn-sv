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
		pages: 11,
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
	}
];

export const paperBySlug = (slug: string) => PAPERS.find((paper) => paper.slug === slug);
