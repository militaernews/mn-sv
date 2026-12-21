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
		slug: 'framing',
		file: 'framing.pdf',
		title: 'What a news channel highlights',
		kind: 'Research paper',
		date: 'December 2026',
		pages: 22,
		summary:
			'Framing markers in the MilitärNews posts, their drift over six years, the audience response – now with bootstrap intervals, corrected tests, a median regression and a hand-coded audit of the markers – and framing by filed bias camp across the whole corpus.',
		abstract:
			'This paper analyses the linguistic framing of the MilitärNews channel (@militaernews) and the response it receives: 25,566 posts from 2020 to 2026, of which 24,986 are German, matched against their view, reaction and forward counts, and 89,058 messages of the MNChat discussion group from a three-month window. We measure what a post opens with, which markers it carries (flags, emoji, quotations, attribution, hedging, calls to action, hashtags), how that style drifts over the years, and how each feature relates to the reaction and forward rates of the post. Every association is reported with a bootstrap interval, a rank-based test, an effect size and a multiple-testing correction, and a median regression holds year, length and media kind constant. A hand-coded audit of the markers measures what the lexical heuristics actually detect: attribution is precise (94%), while the quotation marker is quoted speech only about half the time (43%) and the hedge list is dominated by soll, which mostly marks plans rather than uncertainty – the subscribe banner, by contrast, was missing from the call to action list although it appears in 71% of the posts. A sentiment lexicon induced from the corpus itself is validated at a mean AUC of 0.66 across seed splits – weak, and reported as weak – and links the most positive posts to higher reaction rates (ρ=0.11) without higher forward rates. The group is analysed separately: its volume, reply structure, correlation with the channel rhythm, and the extreme concentration of authorship (Gini 0.93; the top 1% write 62% of the messages). A corpus-wide section compares the camps the sources are filed under (UA, RU and others; only 80 of 885 sources carry a filing): UA-filed posts are the shortest and most emoji-, flag- and link-bearing, RU-filed posts the emoji-poorest. The paper is deliberately descriptive: the corpus shows what was highlighted and what the audience did, not why a single post worked.',
		tags: [
			'news framing',
			'corpus linguistics',
			'style drift',
			'engagement',
			'statistical inference',
			'marker validation',
			'sentiment analysis',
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
		pages: 31,
		summary:
			'How false news spreads through Telegram channels – mechanisms and measurements, a casebook of traceable copy clusters, the picture trail through the Viz provenance index, and a calibration audit of the reliability score.',
		abstract:
			'This paper looks at the spread of false and distorted news through Telegram channels, using the MilitärNews observation stack: Newsmix (continuous collection of public channels, with texts, engagement, edits and a citation graph), Viz (reverse media search and provenance) and the retrieval layer that lets agents query the corpus. It separates the phenomena usually lumped together as "fake news", describes the mechanisms that make spread measurable, and reports what the corpus actually shows – verbatim copying across channels, its time scale, the near-absence of cross-citation between Russian- and Ukrainian-filed channels, corrections and deletions – with the figures and their collection window stated. Two measurement studies extend the picture. Following the matter of a claim, the paper tracks its images: exact images do not cross channels in the Viz hash archive, near-duplicate hashes at loose thresholds group template relatives rather than copies, and in Newsmix copy clusters captions travel verbatim (96.1% byte-identical) while media are shed instead of captions rewritten. Auditing the judge, it finds the corpus\'s automated factuality score predicts institutional form – official status, category, the scoring model – but no measured reliability behaviour, and the editorial rating columns are empty for all 885 sources. The paper also describes the Viz provenance index itself – CLIP and perceptual-hash search, ingestion and deduplication, and what it held on 14 December 2026 – and how the citation graph and the corroboration signals are built. The sober conclusion throughout: the corpus can show how claims move, who repeats whom and what kind of channel presents itself, but it cannot by itself decide whether a claim is false; that still needs external verification.',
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
			'calibration',
			'CLIP',
			'reverse image search'
		]
	},
	{
		slug: 'audience',
		file: 'audience.pdf',
		title: "The audience that isn't there",
		kind: 'Research paper',
		date: 'December 2026',
		pages: 29,
		summary:
			'Subscriber counts vs realised reach (including by filed bias camp), the 90/9/1 participation test in MNChat, and the Newsmix collection system – how it listens, backfills and crawls – with an audit of its own coverage.',
		abstract:
			'A subscriber count is a stock, not an audience – and a catalogue count is a stock, not a collection. This paper puts claimed numbers next to observed ones for the Newsmix corpus. Among 637 active channels, the median post reaches 9.6% of the subscriber count within 24 hours, and a quarter of active channels reach under 5%. Per 1,000 views the typical post earns about 17 reactions and 3 forwards. Inside the MNChat discussion group, the top 1% of authors write 62.8% of all messages and the bottom 90% write 6.9% – participation inequality far steeper than the 90/9/1 rule suggests. The collection itself shows the same pattern: of 885 catalogued sources only 394 are currently wanted and 746 posted within 30 days; 213 of 854 backfills were still incomplete on the morning of 14 December, holding 55.0% of recorded backfill posts; invite-only channels are invisible by construction; and image coverage extends to two channels. The paper also documents the collection system the whole series relies on: accounts and sources, live listening, history backfill, the daily crawl, the data model and the engagement metrics. The reporting rule that spans both halves: every claimed number needs its observed denominator stated next to it.',
		tags: [
			'audience measurement',
			'subscriber counts',
			'view ratio',
			'participation inequality',
			'90/9/1 rule',
			'corpus bias',
			'coverage audit',
			'backfill',
			'missing data',
			'data collection'
		]
	},
	{
		slug: 'retrieval',
		file: 'retrieval.pdf',
		title: 'Retrieval and answering over a war corpus',
		kind: 'Research paper',
		date: 'December 2026',
		pages: 23,
		summary:
			'Lexical baselines for copy-finding over 146,531 posts, the knowledge base that grounds the MNChat clients, and a 170-question persona exam with a model ranking.',
		abstract:
			'Before paying for embeddings, it is worth asking what plain lexical methods already achieve on this corpus. We index 146,531 posts and evaluate BM25 and TF-IDF cosine on 300 copy clusters. Copy-finding turns out to be solved: with a full-text query both methods reach Recall@10 of 1.000, and BM25 degrades more gracefully under realistic query damage (MRR 0.89 vs 0.85 at 50% keywords). The failures are concentrated in a few hard queries – the median query is retrieved perfectly under every variant – and the whole evaluation, index plus 3,000 queries, took 119.2 seconds. The evaluation is a silver standard over verbatim copies, so its message is about the bar dense retrieval must clear: embeddings must justify themselves on paraphrase, questions and cross-language matching, not on finding copies. The second half describes what is built on top: the knowledge base that grounds the MNChat chat clients (chunking, embedding, its HTTP and MCP interfaces – still a small pilot), retrieval-augmented answering in the clients, and a 170-question persona exam in which personas agreed with their user on 50–62% of political questions in the last complete real run, together with the ranking of the answering models.',
		tags: [
			'information retrieval',
			'BM25',
			'TF-IDF',
			'copy-finding',
			'evaluation',
			'multilingual',
			'RAG',
			'MNChat',
			'persona exam',
			'model ranking'
		]
	}
];

/** Papers merged into longer ones in December 2026: old slug -> current slug (permanent redirect). */
export const PAPER_REDIRECTS: Record<string, string> = {
	zombie: 'audience',
	'blind-spots': 'audience',
	'same-photo': 'fakenews',
	reliability: 'fakenews',
	newsmix: 'audience',
	viz: 'fakenews',
	mnchat: 'retrieval'
};

export const paperBySlug = (slug: string) => PAPERS.find((paper) => paper.slug === slug);
