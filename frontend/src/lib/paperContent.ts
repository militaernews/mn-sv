/**
 * The web companion of each research paper: what it establishes and deeper readings than
 * the abstract, each traced to the section of the paper it comes from. Every figure here
 * is quoted from the paper itself - the PDF stays the canonical text.
 *
 * The papers are published in English only: this content is never translated, only the
 * site chrome around it follows the UI language.
 */

export interface PaperInsight {
	title: string;
	/** Two to four sentences with the concrete figures and how to read them. */
	text: string;
	/** Where in the paper it comes from, e.g. "§8.1 · Table 1". */
	source: string;
}

export interface PaperContent {
	/** What the paper establishes, one line each. */
	contributions: string[];
	insights: PaperInsight[];
}

export const PAPER_CONTENT: Record<string, PaperContent> = {
	framing: {
		contributions: [
			'Measures six years of one Telegram news channel: 25,566 posts, their framing markers and their engagement',
			'Audits the lexical markers against human reading instead of only naming them as heuristics',
			'Reports every marker-engagement association with an interval, an effect size and a multiple-testing correction',
			'Separates reactions from forwards - they point in opposite directions for several markers',
			'Compares the discussion group behind the channel and the camps the corpus sources are filed under'
		],
		insights: [
			{
				title: 'The flag comes before the sentence',
				text: 'In 93.6% of German posts an emoji opens the text and in 88.0% a country flag does, with the United States (3,046), Russia (3,010), Ukraine (2,573), Israel (2,358), Germany and Iran (1,520 each) in the lead. What follows is usually a definite article and a noun phrase - die (1,955), der (1,226), EILMELDUNG (958) - rather than a speaker: only 0.6% of posts open with a number and none with a quotation mark. The first line is the whole frame a reader sees in the feed, and it is already a country and a tone.',
				source: '§6 What is highlighted'
			},
			{
				title: 'A picture feed whose text is the measurement',
				text: 'Of the 25,566 stored posts, 17,042 carry images and 7,201 videos against 710 text-only posts, and the median German post is 429 characters (55 words) long. The median post has 10,145 lifetime views (tenth percentile 5,909, ninetieth 14,385). The linguistic markers are therefore measured on short captions attached to pictures - a framing device layered on an image the paper never sees.',
				source: '§5 The corpus'
			},
			{
				title: 'The register changed, and the trend test says so',
				text: 'The share of posts with an exclamation mark rose from 2.2% (2022) to 82.2% (2025) while mentions fell from 94.3% to 79.4% and hashtags from 93.1% to 79.5%. The Spearman correlation with the year is 0.96 for exclamations (permutation p = 0.004), -0.96 for mentions and -1.0 for hashtags; hedging rises with rho = 0.71 but is inconclusive (p = 0.09), and quotation marks show no monotone trend at all. The channel moved from a tagged, self-referential bulletin to a longer, louder, more cautious caption - median length grew from 335 characters in 2023 to 624 in 2026.',
				source: '§7 Style drift · Figure 3'
			},
			{
				title: 'Reactions and forwards are not the same audience',
				text: 'Quoted posts get more of both, but the subscribe banner goes with +0.41 points more reactions and 0.05 points fewer forwards, and a flag lead trades +0.35 reactions for 0.10 fewer forwards. A reaction is cheap approval; a forward carries the message to another audience - the paper reads the split as two behaviours, not one engagement score. The 138 attack-lexicon posts show nothing the sample can resolve.',
				source: '§8 Audience I'
			},
			{
				title: 'Controls shrink some stories and grow others',
				text: 'In the median regression holding year, length and media kind constant, quotation marks keep +2.07 reactions and +0.51 forwards per 1,000 views; the flag lead keeps its split (-1.25 forwards, +1.42 reactions); attribution loses its reaction edge but keeps a small forward advantage. Image (+3.65) and video (+4.17 reactions per 1,000) matter more than any marker, and the year coefficient of +2.35 reactions is the reaction feature rolling out over time - the forward year effect is twenty times smaller.',
				source: '§8.1 · Table 1'
			},
			{
				title: 'Two markers measured less than their names promised',
				text: 'A hand-coded audit of 50 positives per marker puts attribution at 94% precision, but quotation marks at 43% - half of them are names or scare quotes, not quoted speech - and the old hedge list at 54%, dominated by soll marking plans rather than uncertainty. The subscribe banner was correct in 100% of sampled cases yet was missing from the call-to-action list although it appears in 77.6% of posts, and the 705 posts the CTA list does catch are 28% correct, mostly ads and ordinary verbs. The two halves of hedging behave differently in §8, which is why the list was split after the audit.',
				source: '§9 The markers under audit'
			},
			{
				title: 'The sentiment lexicon is weak, and is reported as weak',
				text: 'The lexicon is induced from the corpus itself by random-walk propagation over a 3,088-word co-occurrence graph, validated on held-out seeds at a mean AUC of 0.66 over 20 splits (range 0.42-0.85) and at 0.86 on 16 polar words never used as seeds. On the posts it gives Spearman rho = 0.11 for reactions and 0.07 for forwards; the most positive quartile has the highest reaction rate (1.55% against 1.35% in the most negative) while forwards peak in the third quartile. Negation, irony and war-vocabulary shift are unhandled, so the paper treats this as a first measurement of affective topic, not stance.',
				source: '§4.5 · §8.3 · Table 2'
			},
			{
				title: 'The discussion group is a tiny minority writing most of it',
				text: 'The 89,058 archived messages of three months come from 2,141 authors with a Gini of 0.933: the top 1% write 61.9%, the top 10% 93.1% and the bottom 90% just 6.9%, far steeper than the 90/9/1 rule. The median author writes 2 messages and the busiest 7,060; monthly volume grew from 17,366 to 31,735 while the share of the 22 most active authors rose from 58.7% to 72.0%. Reading the group as a sample of opinion would be reading the loudest twenty people.',
				source: '§10 Audience II'
			},
			{
				title: 'The group answers the channel about an hour later',
				text: 'Over 96 overlapping days the channel posted 17.8 times a day and the group wrote 927.7 messages, with a daily correlation of r = 0.446 (bootstrap interval [0.28, 0.60]). Hourly, the cross-correlation peaks at a lag of one hour (r = 0.35) and decays symmetrically on both sides: publishing drives discussion with a short delay. The most-replied messages - 21 to 60 replies - are not in the archive at all, because they are channel posts forwarded into the group, which the archive does not store.',
				source: '§10 · Figure 5'
			},
			{
				title: 'The camps differ in packaging, not punctuation',
				text: 'Over the 30 days to 16 December, UA-filed channels (22 channels, 14,004 posts) write the shortest posts (286 median characters against 440 un-filed), are the most emoji-dense (89.3% against 33.3% for RU-filed) and are roughly twice as link-bearing (4.7% URLs); RU-filed channels (13) are the emoji-poorest and nearly monolingual (5,508 of 6,046 posts Russian). Quotation marks sit in a narrow 21.2-29.0% band everywhere - shared citation typography rather than a camp signature. Only 80 of 885 sources carry a filing, so this compares small curated groups, with selection entangled in any camp effect.',
				source: '§11 · Table 3'
			}
		]
	},
	fakenews: {
		contributions: [
			'A taxonomy of "fake news" and the axes a corpus can actually observe: provenance directly, intent only by inference',
			'Measured copy networks, cross-camp citation, media recycling, corrections and deletions in the production corpus',
			'A lifecycle model - seed, grow, mutate, harvest, decay - traced on three concrete reports and checked against the record',
			'An audit of the perceptual-hash archive and of the automated factuality score',
			'A clear line between what the corpus shows and what needs external verification'
		],
		insights: [
			{
				title: 'Verbatim copies travel in hours, and never across languages',
				text: 'Over 30 days the corpus holds 255,163 distinct texts longer than 80 characters; 28,732 appear in at least two channels and 2,085 in at least three (9,527 posts). For the latter the median time from first to last copy is 4.2 hours (a quarter finish in 38 minutes, the slowest tenth take over 33 hours), the average text reaches 4.2 channels and the most-copied one 39 - and not a single cluster mixes languages, because a translation is a different text, so cross-language spread is undercounted by construction.',
				source: '§3.1 Verbatim copying'
			},
			{
				title: 'The camps cite almost only themselves',
				text: 'The whole weighted citation graph on 16 December gives 119 within-camp edges (UA citing UA 97 citations, RU citing RU 117) and exactly one cross-camp edge, from UA to RU, with none the other way. Permuting camp labels over the 11 filed UA/RU channels that appear in the graph yields 4.9 expected cross-camp edges and observes one or fewer in 1.4% of 10,000 permutations (p = 0.014). With 11 channels the test is small, but the homophily it measures is large - cross-border spread must go through forwarding, translation or screenshots rather than citation.',
				source: '§3.2 · citation table'
			},
			{
				title: 'A hash proves identity, not provenance',
				text: 'Of 1,577 indexed items carrying a 64-bit difference hash, none shares its hash with another: exact media never cross a channel in this archive. Grouping by Hamming distance shows why a loose threshold misleads - at distance 4, seven clusters and none crossing channels; at 8, 26 clusters of which 2 cross; at 10, 37 and 6; at 14, 56 and 16 - while in those same clusters a single shared caption grows from 1 of 26 to 11 of 56. Loose thresholds group template relatives (the same stock graphic, the same meme layout), so a reverse-search hit is a candidate list, not a chain of custody.',
				source: '§3.3 Media recycling · §18.1 The hashes'
			},
			{
				title: 'Corrections are rare, and mostly one price ticker',
				text: 'The record shows 538 edits and 59 deletions, but 519 edits belong to one automated price ticker rewriting the same message several times a minute; only 19 edits elsewhere are genuine, and some of those are tickers too. What remains is exact: the original text is preserved next to its replacement, so a claim can be followed from its first version to its correction - the part of the correction record the literature says matters most. Deletions are a lower bound, since Telegram keeps no public tombstone.',
				source: '§3.4 Corrections and deletions'
			},
			{
				title: 'Copy clusters have a fast mode and a slow mode',
				text: 'The casebook of the most copied texts shows two modes rather than one virality number: the most copied cluster took 22 days to reach 37 channels, while a promotion finished in 3.2 hours and three channel ads each reached 19 channels within a working day. A scam message claiming "VIP access" ran for more than five days - the slowest and least news-like cluster. Reach in that table is summed subscriber count, an upper bound with heavy overlap: useful for ranking, not for audience.',
				source: '§4 Casebook'
			},
			{
				title: 'The seed can be a family of mirrors',
				text: "The earliest copies of the hostile-list claim came from six channels of one brand within 102 seconds of each other (03:00:48, then +13 s Zaporizhzhia, +25 s Mykolaiv, +58 s Kyiv, +83 s Odesa, +102 s Luhansk). A single-channel provenance analysis would name one seed and miss that the sowing was done by a mirror family - the paper's clearest argument for storing every copy rather than the first.",
				source: '§5.3 A: a mirror family does the sowing'
			},
			{
				title: 'A heavy tail is the signature of a branching process',
				text: 'Copy-cluster lifetimes are heavy-tailed - 47 minutes at p25, 4.6 hours at p50, 36.6 hours at p90 - which is what a branching process predicts: below one copy per copy a cluster dies within the hour, above one a few run for days. In the classic rumour model the process ends by saturation, not refutation: a spreader stops when meeting someone who already knows the story. That fits the 22-day cluster that was never corrected in the observed record.',
				source: '§5.1 What proves each stage'
			},
			{
				title: 'Rewriting can dominate copying',
				text: 'Cluster C had 20 posts in 20 channels, yet only one carries the exact seed text: the other 19 are variants - shorter excerpts, added commentary, a different framing. Copying is not the only mechanism; rewriting is, and an exact-match system would score this cluster almost as zero. The casebook counts variants as "a different text with the same opening", so mutation is countable but not semantically aligned.',
				source: '§5.5 C: the matter mutates'
			},
			{
				title: 'The factuality score is a genre detector',
				text: 'The stored factuality score covers 59 of 885 sources (6.7%), each judged on 25 posts by one of three free models. It ranks official above non-official channels at AUC 0.803 (95% interval [0.643, 0.932]); official share rises from 8% of score-2 channels to 100% of score-5 channels (Fisher p = 0.002), and category and model identity leak in too. Against behaviour it is flat: view ratio rho = 0.14 (p = 0.28), reactions -0.05, forwards 0.07, edits 0.18, deletions 0.11 - only archive size survives a Bonferroni correction (rho = 0.41). The editorial rating columns are empty for all 885 sources, and the corroboration overlap - the one behavioural truth - is seven channels.',
				source: '§20 · Tables 1 and 2'
			},
			{
				title: 'What would make the score an instrument',
				text: 'Three repairs would turn the grade into a measurement: run corroboration signals for all scored channels so validation samples reach hundreds instead of seven; rescore a fixed subset with every model and a human rater and publish inter-rater agreement; and fill the editorial columns for a calibration subset, since even 100 human ratings would anchor the automated scale. Until then the honest label for the number is estimated institutional factuality - a prior for review, never a verdict on a claim.',
				source: '§20.4 What would make it a measurement'
			}
		]
	},
	audience: {
		contributions: [
			'Measures the gap between claimed subscribers and observed reach across 637 active channels',
			'Tests whether the gap closes with channel size - it does not',
			"Checks the discussion group's participation against the 90/9/1 rule",
			'Audits the catalogue itself: 885 claimed sources against what is wanted, observed and active',
			'Documents the structural blind spots - unjoinable channels, incomplete backfills, thin metadata - and five reporting rules'
		],
		insights: [
			{
				title: 'A subscriber is not a reader',
				text: 'Across 637 active channels the median post reaches 9.6% of the subscriber count within 24 hours, with an interquartile range of 5.0-16.4% and a 90th percentile of 25.4%: the typical news post is counted by roughly one in ten subscribers on its first day. Using lifetime views instead of 24-hour views raises the median to 13.1% and lowers the share of channels under 5% from 24.3% to 16.2% - the window changes the number, never the picture.',
				source: '§3 How much of the audience shows up?'
			},
			{
				title: 'Size buys reach, not attention',
				text: 'Median 24-hour views scale almost proportionally with subscribers (log-log slope 1.02, 95% bootstrap interval [0.97, 1.06], Pearson r = 0.86), yet the median view ratio stays between 8% and 13% in every bucket from 1,000 to over a million subscribers, and varies by more than an order of magnitude between the 5th and 95th percentiles. A bigger channel reaches more people; it does not reach a bigger share of them.',
				source: '§3 · Table 1'
			},
			{
				title: 'The filing separates reach more than any other property',
				text: 'UA-filed channels reach a median 17.5% of subscribers per post against 6.3% for RU-filed, 7.8% for other-filed and 9.6% for the 590 un-filed ones (Mann-Whitney UA vs RU p = 0.015, UA vs un-filed p = 0.017, both surviving a Benjamini-Hochberg correction at q = 0.034; RU and other-filed show nothing against un-filed). Only 80 of 885 sources carry the free-text filing and 55 of them are active feed sources, so the paper reads this as curation as much as a camp effect - but the UA-filed minority is plainly not a random slice.',
				source: '§3 · Table 2'
			},
			{
				title: 'A quarter of the channels reach one subscriber in twenty',
				text: 'Calling a channel a zombie-audience candidate when it is active, claims a substantial base and reaches little of it: 10 channels (1.6%) reach under 1% per post, 39 (6.1%) under 2%, and 155 (24.3%) under 5% - 120 of those with more than 20,000 subscribers. Posting volume does not explain it (Spearman rho with posts per day = -0.03, p = 0.47), and the share under 5% is still 17% among million-subscriber channels. The view ratio cannot tell an archive-like official channel from an inflated one; it establishes the size of the phenomenon.',
				source: '§4 Zombie audiences · Table 3'
			},
			{
				title: 'The funnel narrows by two more orders of magnitude',
				text: 'At the median active channel, reactions are 1.67% of 24-hour views (interquartile 0.62-3.14%) and forwards 0.34% (0.17-0.63%). Of every 10,000 subscribers, about 960 view a post within a day, about 16 react and about 3 forward it - three nested minorities. Any claim about "what the audience thinks" built on reactions speaks for the second-smallest group.',
				source: '§5 The participation funnel'
			},
			{
				title: 'The 90/9/1 rule understates the skew',
				text: "Among the 2,141 authors who posted at least once in MNChat, the top 1% (22 people) wrote 62.8% of all messages, the next 9% (193) wrote 30.4% and the bottom 90% (1,926) wrote 6.9%; the Gini is 0.933, the median author wrote 2 messages and 49.0% wrote exactly once. Only 664 authors (31.0%) ever replied although replies are 28.7% of messages. And the rule's largest class - the 90% who never contribute - cannot even be seen in a message archive, so the true lurker share is necessarily higher.",
				source: '§6 MNChat and the 90/9/1 rule'
			},
			{
				title: 'The catalogue is a claimed number too',
				text: "Four true counts describe the collection and differ by up to a factor of two: 885 catalogued sources, 394 currently wanted (111 active + 318 collect-only, their union), 856 (96.7%) that ever yielded a post and 746 that posted within 30 days - of which 719 within 7 days and 573 within the last day. Meanwhile 29 sources never yielded a post and 93 have been silent for over 90 days: 122 catalogue entries (13.8%) without a current voice. The audience analysis's 637 channels are the recently active set further restricted to 20+ posts, 1,000+ subscribers and a non-zero median.",
				source: '§7 The catalogue is also a claimed number · Figure 4'
			},
			{
				title: 'The archive is least complete where it matters most',
				text: 'Backfill status exists for 854 sources: 627 (73.4%) complete, 227 incomplete on 13 December - and those incomplete channels held 3,641,274 of the 6,424,410 backfilled posts (56.7%). Incomplete channels are the deep ones (median 14,464 recorded posts against 1,787 for completed), 74% had not yet reached before 2024, and the backfill error column is empty even for them: incompleteness is silent, discoverable only from the done flag. The median observed span per channel is 1.75 years (90th percentile 4.8), so any longitudinal claim must be conditioned on completion, not on the oldest stored post.',
				source: '§8.2 Incomplete archives'
			},
			{
				title: 'Metadata is inference, and media coverage is a sliver',
				text: 'Source-level metadata is thin: the language field is set for 1 of 885 sources, the category for 0, the bias filing for 79-80 - channel language and topic are reconstructed from posts throughout the series. The media archive is thinner still: its 1,595 sightings in the audit window come from just two channels, against 885 catalogued sources, so text coverage (856 channels) and image-hash coverage (2) differ by orders of magnitude and must never be quoted interchangeably. Invite-only channels are invisible by construction, though 819 sources carry a public username.',
				source: '§8.3 · §8.4'
			},
			{
				title: 'Five rules for quoting this corpus',
				text: 'The audit reduces to five reporting rules: quote realised reach with subscriber counts (the median channel reaches 9.6% per post, a quarter under 5%); name the population (885 catalogue, 394 wanted, 856 observed ever, 746 active in window); condition archives on backfill (26.6% were incomplete on 13 December); treat metadata as inference; and state media coverage separately. For a channel with a million subscribers and a 3% view ratio the honest reading is "about 30,000 people see a typical post, and the other 970,000 are a claim, not an audience."',
				source: '§10 What the claimed numbers cannot show'
			}
		]
	},
	retrieval: {
		contributions: [
			'Establishes a silver-standard copy-finding benchmark: 300 copy clusters over a 146,531-post index',
			'Compares BM25 and TF-IDF across five query variants from full text to half-deleted keywords',
			'Tests the two methods query by query instead of comparing their means',
			'Maps where the failures live and what retrieval depth actually buys',
			'Documents the MNChat knowledge base, the persona exam and the model ranking built on the same corpus'
		],
		insights: [
			{
				title: 'Copy-finding is solved by classical methods',
				text: 'Over 146,531 multilingual war-news posts (14 days, median length 401 characters; Russian 72,395, Ukrainian 35,531, English 21,132, German 8,292) both methods recover verbatim copies perfectly from full-text queries: Recall@10 1.000 for BM25 and TF-IDF, MRR 0.990 and 0.997. Relevance is a silver standard - the relevant documents are the other copies of the same text - which is exactly why the degraded query variants exist: they create the separation that the easy task cannot.',
				source: '§2 · §4 · Table 1'
			},
			{
				title: 'BM25 wins exactly where the query loses information',
				text: 'Paired over the same 300 queries, TF-IDF is ahead on full text by 0.007 MRR (95% interval [0.002, 0.013], p = 0.046; better on 4 queries, worse on none). With an opening-only query BM25 leads by 0.020 ([0.009, 0.032], p = 0.0004; 20 against 2), with every third word deleted by 0.045 ([0.024, 0.066], p < 0.0001; MRR 0.894 against 0.849, 42 against 6) and with 50% keywords by 0.036. The body-only variant shows nothing (-0.009, p = 0.09). The advantage grows as the query degrades - the length normalisation and term-frequency saturation BM25 is designed with.',
				source: '§4 Results'
			},
			{
				title: 'The failures are concentrated, not diffuse',
				text: 'The median Recall@10 is 1.000 for every variant under both methods: at least half of all queries retrieve every relevant copy perfectly, even when the query has half its words deleted. The means below 1.000 are dragged down by a minority of hard queries - short clusters, generic openings, vocabulary that is mostly function words - so a system that widens the query or the candidate depth when the first results look weak would close most of the remaining gap, while one that treats the mean as typical would misjudge both methods.',
				source: '§5 Where the failures live'
			},
			{
				title: 'Depth buys back the tail',
				text: "At the hardest variant (50% keywords), raising the retrieval depth from 5 to 20 lifts BM25 recall from 0.961 to 0.980 and TF-IDF from 0.931 to 0.980; between depth 10 and 20 alone about one relevant copy in a hundred is recovered. But the ranking metrics say depth is not the binding constraint: under degradation BM25's advantage shows in MRR (0.887-0.917) far more than in Recall@10 - relevant copies surface earlier, not merely eventually - which is the advantage an editor-facing top-few list cares about.",
				source: '§5 · Table 2'
			},
			{
				title: 'Lexical retrieval at corpus scale is cheap',
				text: 'Building a 60,000-feature 1-2-gram inverted index (8,349,036 non-zero entries, mean document length 66.7) over 146,531 posts and answering all 3,000 evaluation queries (300 clusters × 5 variants × 2 methods) took 119.2 seconds wall-clock on one machine - no embedding model, no GPU, no network service, with BM25 using the standard Okapi form (k1 = 1.5, b = 0.75). Whatever dense retrieval adds must be justified on the tasks lexical methods cannot do, not on cost.',
				source: '§2 Corpus and index'
			},
			{
				title: 'Language does not complicate copy-finding',
				text: 'For full-text queries, Russian (116 queries), Ukrainian (74) and English (82) all reach Recall@10 of 1.000 under both methods, with MRR between 0.983 and 1.000. A copy cluster shares script and vocabulary, so the task is language-independent - which also means the evaluation says nothing about cross-language retrieval (a German query for a Russian original), where lexical methods fail by construction and embeddings or translation must do the work.',
				source: '§4 · Table 3'
			},
			{
				title: 'What the silver standard cannot show',
				text: 'Verbatim copies are the easiest positives in information retrieval: a paraphrased report of the same event, a translation or a post that merely shares a topic would be ranked by entirely different evidence. Three gaps follow - semantic relevance (the RAG case) needs a human-judged gold set, the production stack chunks long texts while this evaluation indexes whole posts, and edited near-copies fall outside the exact clusters. The recommended posture is hybrid by default: BM25 for exact and near-exact matching, dense retrieval for paraphrase, with the lexical baseline kept in the loop whenever the embedding model or chunking changes.',
				source: '§6 · §7 The production retriever'
			},
			{
				title: 'The dense production stack has a bar to clear',
				text: 'The deployed mn-rag service chunks news texts with 1,200-character chunks and 200 overlap, embeds them with a locally hosted model and searches them by vector similarity in Qdrant, with point ids derived deterministically from source location so re-ingests overwrite instead of duplicating. That design targets the semantic case and is right for question answering - but on copy-finding a BM25 index that builds in minutes is already at ceiling, so a dense pipeline that cannot find verbatim copies at the same rate would be a regression, and one that merely matches BM25 has bought nothing measurable.',
				source: '§7 · §13.2-13.3'
			},
			{
				title: 'The persona exam has a bandwidth of about eight points',
				text: "The exam is 170 fixed questions across eight topics (Ukraine 22, Germany 21, the seven-party cluster 27, the rest 20 each), answered by the user as reference and by each persona, scored by a keyword stance rubric that weights agreement fully, neutrality at a quarter and contradiction at zero. With 170 questions a share near 50% carries a 95% binomial interval of about ±7.5 points, so two personas - or two models - within roughly eight points are not distinguishable by the exam alone. The rubric rewards mirroring the user's positions, not being correct or interesting.",
				source: '§15.1-15.2'
			},
			{
				title: 'The model ranking is a judge without a judge model',
				text: 'Persona fidelity is weighted from four inspectable axes - style (the persona\'s characteristic vocabulary, 0.4), role (staying in character, 0.3), length (0.2) and language (0.1) - rather than a model judging another model. That makes every score reproducible but blunt: a model can score well on style by repeating catchphrases, which is why the per-axis values are reported next to the total. A model that failed to answer at all is listed separately and not ranked, since a zero would mix "bad at the persona" with "did not run".',
				source: '§16 Model ranking'
			}
		]
	}
};
