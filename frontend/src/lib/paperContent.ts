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

export interface PaperPart {
	/** The paper's own part, e.g. "Style drift" or "The discussion group". */
	title: string;
	insights: PaperInsight[];
}

export interface PaperContent {
	/** What the paper establishes, one line each. */
	contributions: string[];
	/** The deep-dive insights, grouped along the paper's own sections. */
	parts: PaperPart[];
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
		parts: [
			{
				title: 'The corpus',
				insights: [
					{
						title: 'A census of what was stored, not of what was posted',
						text: "The channel record covers 25,566 stored posts from 29 August 2020 to 15 December 2026 - 2,300 days at a mean of 11.1 posts a day, rising to 16.9 over the last year - and 24,986 of them are German. Deleted posts that were never observed are absent and the earliest years may be incomplete, so it is a census of the collector, not of the channel. Albums are stored once, and 24-hour engagement exists only for recent posts (27.2% of the trailing 30 days' rows, none older), which is why every engagement figure in the paper is a lifetime reading and the newest posts are slightly under-counted.",
						source: '§3 Data · §3.1 How the channel record is collected'
					},
					{
						title: 'The stock of attention behind the rates',
						text: 'Summed over the German posts, the channel has accumulated 266.0 million lifetime views, 3.87 million reactions and 1.31 million forwards. These are the totals the rate analysis divides by - a stock accumulated over six years, which is exactly why the paper reports rates per view rather than raw counts when comparing years.',
						source: '§3.2 What the posts are'
					},
					{
						title: 'A picture feed whose captions are the measurement',
						text: 'Of the stored posts, 17,042 carry images, 7,201 videos, 33 GIFs and only 710 are text-only, so the channel is a picture feed with a caption - and the caption is what the linguistic measures see. The median German post is 429 characters (55 words), a quarter are 258 or shorter and a tenth 995 or longer, with a median of 10,145 lifetime views (tenth percentile 5,909, ninetieth 14,385).',
						source: '§5 The corpus'
					}
				]
			},
			{
				title: 'What the channel highlights',
				insights: [
					{
						title: 'The flag comes before the sentence',
						text: 'In 93.6% of German posts an emoji opens the text and in 88.0% a country flag does, led by the United States (3,046), Russia (3,010), Ukraine (2,573), Israel (2,358), Germany and Iran (1,520 each). The opening words after it are usually a definite article and a noun phrase - die (1,955), der (1,226), EILMELDUNG (958), das (654), ein (493), Trump (395), Russland (369) - rather than a speaker: only 0.6% of posts open with a number and none with a quotation mark. Capitalised words appear in the first line of 13.5% of posts and capital letters are 9.1% of all letters.',
						source: '§6 What is highlighted'
					},
					{
						title: 'Every post is also a pointer',
						text: 'The channel mentions itself in 20,323 posts (81.3%) and the MNChat group in 9,496 (38.0%): the typical post is not only a report but a pointer into the network. The topic tags are the countries the channel reports on - #Russland 5,305 times, #Ukraine 4,981, #USA 4,185, #Israel 3,745, #Iran 2,580, #Deutschland 1,818 - with #Eilmeldung 931 times for the breaking-news frame, and 82.6% of posts carry a hashtag at all.',
						source: '§6 · marker prevalence'
					},
					{
						title: 'It reports, it does not ask',
						text: 'Beyond the opening, an exclamation mark appears in 43.0% of posts, a quotation mark in 32.2%, a source word in 23.2%, a hedge in 18.4% and the subscribe banner in 77.6%, while only 5.0% contain a question mark and 0.0% end with a question. The rare markers are the attack lexicon (0.6%) and other calls to action (2.8%). The channel is a broadcast in the literal sense: statements with emphasis, not questions to an audience.',
						source: '§6 · Figure 2'
					}
				]
			},
			{
				title: 'Style drift',
				insights: [
					{
						title: 'A change of register that survives a permutation test',
						text: 'The share of posts with an exclamation mark rose from 2.2% (2022) to 82.2% (2025) while mentions fell from 94.3% to 79.4% and hashtags from 93.1% to 79.5%. The Spearman correlation with the year is 0.96 for exclamations (permutation p = 0.004), -0.96 for mentions (p = 0.002), -1.0 for hashtags and 0.86 for source words (p = 0.02); hedging rises with rho = 0.71 but is inconclusive (p = 0.09), and quotation marks show no monotone trend (rho = 0.31, p = 0.52). The median post length grew from 335 characters (2023) to 624 (2026): a tagged, self-referential bulletin became a longer, louder, more cautious caption.',
						source: '§7 Style drift · Figure 3'
					},
					{
						title: 'Read the years with their gaps',
						text: "2020 starts in August and 2026 stops on 15 December, so both edge years are partial and their rates are not directly comparable with the full ones. The reaction rate per year is only comparable from 2022 on: the median jumps from 0.00% in 2020-21 to 1.02% in 2022 and 1.60% in 2025, and the early zeros reflect Telegram's reaction feature and its collection, not an audience that refused to react. Median views rose from 6,866 (2022) to 11,102 (2024).",
						source: '§5 · §7 · Figure 1'
					}
				]
			},
			{
				title: 'Audience I: reactions and forwards',
				insights: [
					{
						title: 'Reactions and forwards are not the same audience',
						text: "Across all German posts the median reaction rate is 1.41% of views and the median forward rate 0.33%, on a median of 10,145 views. Quoted posts (n = 8,054) get +0.15 points more reactions [0.12, 0.17] and +0.07 more forwards [0.06, 0.08]; the subscribe banner (19,398) gets +0.41 reactions [0.37, 0.44] but -0.05 forwards [-0.06, -0.04]; the flag lead (23,389) trades +0.35 reactions [0.27, 0.42] for -0.10 forwards [-0.13, -0.07], the largest effect size of the markers (Cliff's delta 0.14). Attribution and epistemic hedging gain forwards (the latter loses reactions), and the 138 attack-lexicon posts show nothing the sample can resolve. A reaction is cheap approval; a forward carries the message to another audience - the split is read as two behaviours, not one engagement score.",
						source: '§8 · the marker table'
					},
					{
						title: 'Controls shrink some stories and grow others',
						text: 'In the median regression holding year, log length and media kind constant, quotation marks keep +2.07 reactions [1.80, 2.34] and +0.51 forwards per 1,000 views; the flag lead keeps its split (-1.25 forwards, +1.42 reactions); attribution loses its reaction edge but keeps a forward advantage (+0.17 [0.08, 0.26]). Image (+3.65 reactions) and video (+4.17) matter more than any marker, longer posts get fewer reactions (-1.69) but more forwards (+0.42), and the year coefficient of +2.35 reactions [2.26, 2.43] per year is the reaction feature rolling out - the forward year effect is twenty times smaller (+0.04).',
						source: '§8.1 · Table 1'
					},
					{
						title: 'Length moves forwards, media kind moves everything',
						text: 'The reaction rate is flat across a twentyfold range of post length (1.26-1.45%, highest in the middle bands) while the forward rate rises from 0.29% to 0.38% with length. Media kind matters more: image and video posts both sit at 1.43-1.44% median reaction, GIFs at 1.36%, and the 710 text-only posts at 0.87% with a lower median view count (7,769 against 10,315 for images) and the only clearly lower forward rate (0.20%).',
						source: '§8 · Figure 4'
					},
					{
						title: 'Markers travel in packs',
						text: "The mention and the hashtag appear together in 97.1% of the posts that carry either, because the house footer contains both, and the exclamation mark co-occurs with each of them at 46.6%. The quotation mark pairs weakly with everything (Jaccard at most 0.27), which fits the audit's finding that it is a heterogeneous marker rather than one style. Any per-marker association is therefore measured against posts that also carry other markers - the regression is what separates them.",
						source: '§8.2 What co-occurs'
					},
					{
						title: 'The sentiment lexicon is induced, and weak by design',
						text: 'No labelled sentiment data exists for war reporting, so the lexicon is propagated over a co-occurrence graph of 3,088 words (2.6 million edges, window 5) from 40 polar seed words (19 positive, 21 negative) by random walk with restart (alpha = 0.5). Validated by inducing on half the seeds and ranking the other half over 20 splits: mean AUC 0.66 (range 0.42-0.85), and 0.86 on 16 polar words never used as seeds. It ranks words better than it separates them in magnitude, and the paper says so before showing any sentiment result.',
						source: '§4.5 Sentiment by lexicon induction'
					},
					{
						title: 'Affective topic, not stance',
						text: "The valence score has Spearman rho = 0.11 with reactions (p < 10^-60) and 0.07 with forwards (p = 10^-29) - small effects on a large sample. By quartile: the most positive quartile has the highest reaction rate (1.55%, +0.15 [0.11, 0.19] against the middle), the most negative the lowest (1.35%, -0.05 reactions and -0.06 forwards), and forwards peak in the third quartile (0.38%), not the fourth (0.33%). War reporting is negative by construction: the negative quartile is mostly the most violent events, the positive one the institutional ones (agreements, aid, diplomacy). Negation, irony and the domain shift of war vocabulary are unhandled - this is a first measurement of affective topic, not of the author's mood.",
						source: '§8.3 Sentiment · Table 2'
					}
				]
			},
			{
				title: 'The markers under audit',
				insights: [
					{
						title: 'Precision, not recall - and no second coder',
						text: 'The audit reads 50 sampled positives per marker (fixed seed) and asks whether each really means what the paper says it marks. It is single-coded and covers positives only, so it estimates precision with a Wilson interval, never recall, and there is no inter-coder reliability coefficient. The numbers: attribution 47/50 (94%, misses are offiziell used as an adverb), quotation 21/49 (43%), the old hedge list 27/50 (54%), the subscribe banner 40/40 (100%), the other call-to-action list 11/40 (28%).',
						source: '§4.4 · §9 The markers under audit'
					},
					{
						title: 'Two markers measured less than their names promised',
						text: 'The quotation marker is quoted speech only about half the time - it fires on ship, drone and newspaper names and scare quotes as often as on quotations - so the engagement finding describes "posts that use quotation marks", not "posts that quote". The old hedge list is dominated by soll/sollte/sollen for planned or reported futures ("15,500 adults are to be trained"), which is why it was split into an epistemic and a modal list, and the two halves then behave differently in the engagement analysis. The CTA list missed the house banner that appears in 71% of the posts - the exact opposite of a rare event - and the 705 posts it catches are mostly product ads and ordinary verbs.',
						source: '§9'
					}
				]
			},
			{
				title: 'The discussion group',
				insights: [
					{
						title: 'A spike, not a slope',
						text: "The 89,058 archived messages of three months come from 2,141 authors with a Gini of 0.933: the top 1% write 61.9%, the top 10% 93.1% and the bottom 90% just 6.9%, far steeper than the quoted 90/9/1 rule. The median author writes 2 messages and the busiest 7,060. And the rule's largest class - the 90% who never write - cannot be seen in a message archive at all, so the true lurker share is necessarily higher: what is measured is the shape of the contributing side, and it is a spike.",
						source: '§10 Audience II: the MNChat conversation'
					},
					{
						title: 'Short messages, few replies',
						text: 'A group message has a median of 78 characters (a tenth above 296); 28.7% are replies, 10.7% end with a question mark and 21.3% contain an emoji. Conversation is the exception: the median parent message has one reply and the 90th percentile has two.',
						source: '§10'
					},
					{
						title: 'Growth and concentration moved together',
						text: 'Monthly volume rose from 17,366 messages in September to 31,735 in October and 28,966 in November (10,991 in the first half of December), while the share written by the 22 most active authors of each month rose from 58.7% to 72.0%. The group got bigger and its loudest voices got louder faster - which matters for anyone reading it as a sample of opinion.',
						source: '§10'
					},
					{
						title: 'The group answers about an hour later',
						text: "Over the 96 overlapping days the channel posted 17.8 times a day and the group wrote 927.7 messages, with a daily correlation of r = 0.446 (95% bootstrap interval [0.28, 0.60]). Hourly, the cross-correlation peaks at a lag of one hour (r = 0.35) and decays symmetrically on both sides: publishing drives discussion with a short delay, and a news channel explains part of the group's rhythm, not all of it.",
						source: '§10 · Figure 5'
					},
					{
						title: 'The most-discussed messages are not in the archive',
						text: 'The ten most-replied messages of the window (21 to 60 replies each) are all absent from the archive, because the archive keeps what people write, not the channel posts forwarded into the group - the most-discussed objects are exactly the news posts it does not store. Reply structure shows it: 61 missing parents can be matched to a channel post within one minute of their first reply, and those posts have a median of 3 comments (90th percentile 12, maximum 18).',
						source: '§10'
					}
				]
			},
			{
				title: 'The filed camps',
				insights: [
					{
						title: 'Packaging differs more than punctuation',
						text: "Over the 30 days to 16 December (655 channels, 296,327 posts of at least 80 characters, at least 20 per channel, per-channel shares then medians), UA-filed channels (22 channels, 14,004 posts) write the shortest posts (286 median characters against 440 un-filed), are the most emoji-dense (89.3% against 33.3% for RU-filed), the most flag-bearing (8.1%) and the most link-bearing (4.7% URLs, roughly double every other group); RU-filed channels (13) are the emoji-poorest and nearly monolingual (5,508 of 6,046 posts Russian). Exclamation marks run inversely to emoji - most frequent in the un-filed remainder (9.0%), least in UA-filed posts (4.1%) - and quotation marks sit in a narrow 21.2-29.0% band everywhere: shared citation typography of the region's languages, not a camp signature.",
						source: '§11 · Table 3'
					},
					{
						title: 'What the camp table cannot mean',
						text: 'Only 80 of 885 sources carry a filing (UA 25 channels, RU 15, the rest spread over AZ, SY, IR, CN, IL, ZA, TR and a long tail), 55 of the filed sources are active feed sources and only 2 of the filed channels with an analysis row are official: the filing is editorial curation, not a measured leaning, and "un-filed" is a residual mixing languages and genres, not a fourth camp. Presence markers measure how a post presents itself, not what it claims. Meanwhile the paper\'s own channel is un-filed and carries an emoji in 99.9% of its posts - above every camp median - so the camps section is a cross-channel background for one outlier, not a verdict on it.',
						source: '§11 · §5'
					}
				]
			},
			{
				title: 'What it supports, and its limits',
				insights: [
					{
						title: 'Five supported claims, four it cannot make',
						text: 'Supported: the framing is flag-first and self-referential; the style changed substantially over six years with permutation-tested monotone trends; the audience responds in a patterned way (quotation and banner go with reactions, the flag lead trades forwards for reactions, text-only posts get less of both, and the group follows the channel within about an hour); the group is extremely concentrated; and the filed camps differ in packaging. Not supported: why any association exists (a quoted post may just be a different kind of event), any causal reading (some confounders are held constant, not all, and there is no experiment), any reach of the group (89,058 messages, unknown number of readers), and per-post comments except in the 61 linked cases.',
						source: '§12 What the numbers support'
					},
					{
						title: 'Where the inference stops',
						text: 'Construct validity: the markers are lexical proxies, views are counted after a short exposure and reactions existed for only part of the series. Internal: posts are not randomised and the event itself - a major escalation attracts both sourcing and forwards - is the biggest unobserved confounder. External: one channel, one language, one country, one platform. Statistical: with 25,000 posts a thousandth of a point can be significant, so intervals and effect sizes are reported, every resample has one fixed seed (20261216), and thin groups like the 138 attack-lexicon posts inherit small-sample bootstrap bias. Reproducibility: every number comes from analyze2.py reading the exported CSVs into results2.json, and the camps table from camps.sql (camps_fresh.txt), under SciPy 1.18 and statsmodels 0.15 on Python 3.13.',
						source: '§13 Threats to validity · §14'
					}
				]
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
		parts: [
			{
				title: 'What a corpus can observe',
				insights: [
					{
						title: '"Fake news" is a bag of different things',
						text: 'The paper separates six kinds - fabrication, distortion, misattribution, manipulation, recycling, satire - because they spread by different mechanisms and one label hides that. Two axes matter: intent, which separates misinformation (false, no intent) from disinformation (false, deliberate) and malinformation (true but harmful), as Wardle and Derakhshan systematise; and provenance, which separates items carrying their true origin from items whose origin is hidden. Only the provenance axis is directly observable from outside - intent is always inferred.',
						source: '§2.1 A taxonomy of "fake news"'
					},
					{
						title: 'The record at a glance',
						text: 'The corpus holds 885 tracked channels (111 marked active, 80 filed by region: UA 25, RU 15, AZ 5, SY 5, IR 4, CN 3, IL 3, ZA 3, TR 2 and a long tail), 9,824,003 post texts from 2015-10-30 to 2026-12-15 in ru 3,871,839, uk 2,750,834, und 921,688, en 847,848, de 772,717, fa 186,675, az 113,501 and tr 84,741, 11.1 million engagement readings, 873 channel profiles and a citation graph of 205 weighted edges (402 citations). The record table also lists 88 corroboration channels with 15,332 posts (2,422 corroborated, 1,347 sourced) and 538 observed edits and 59 deletions. That is a large textual record with a modest channel panel - the right shape for studying mechanisms, not for estimating global prevalence.',
						source: '§2.3 The observable record'
					},
					{
						title: 'Why Telegram is the right observation point',
						text: 'Forwarding is a first-class action and the forward header carries the origin channel - a rare, honest piece of provenance. Channels are broadcast feeds without a recommendation feed, so the network of republication is the main distribution mechanism and therefore the main thing to measure. Public channels are readable without an account, which makes the corpus legally and ethically buildable, and the audience is multilingual: one event appears in Russian, Ukrainian, English and German within hours, so a claim can cross a language border as well as a channel border.',
						source: '§2.2 Why Telegram'
					}
				]
			},
			{
				title: 'The copy network',
				insights: [
					{
						title: 'Verbatim copies travel in hours, and never across languages',
						text: 'Over 30 days the corpus holds 255,163 distinct texts longer than 80 characters; 28,732 appear in at least two channels and 2,085 in at least three (9,527 posts). For the latter the median time from first to last copy is 4.2 hours (249 minutes), a quarter finish within 38 minutes and the slowest tenth take over 33 hours; the average text reaches 4.2 channels and the most-copied one 39. Not a single cluster mixes languages - identical text is copied verbatim, so a translation is a different text and a different cluster, and cross-language spread is undercounted by construction. The Russian copy network is nearly three times the Ukrainian one in this panel, which reflects the channel mix as much as the ecosystem.',
						source: '§3.1 Verbatim copying'
					},
					{
						title: 'The camps cite almost only themselves',
						text: 'The whole weighted citation graph on 16 December, grouped by filing: other/un-filed pairs 85 edges (187 citations), UA citing UA 67 (97), RU citing RU 52 (117), UA citing RU exactly 1, RU citing UA 0. Within-camp citation is substantial (119 edges), across camps it is one edge. Permuting the camp labels of the 11 filed UA/RU channels that appear in the graph (6 UA, 5 RU) over 10,000 permutations gives 4.9 expected cross-camp edges, with the observed 1 or fewer in 1.4% of permutations (p = 0.014). With 11 channels that is a small test, but the homophily it measures is large - and it means cross-border spread must go through other paths: forwarding without citation, translation or screenshots.',
						source: '§3.2 Cross-channel citation'
					},
					{
						title: 'A hash proves identity, not provenance',
						text: 'Of the 1,577 indexed items carrying a 64-bit difference hash, none shares its hash with another: exact media never crosses a channel in this export. Grouping by Hamming distance shows why a loose threshold misleads - at distance 4 there are 7 clusters and none crosses a channel; at 8, 26 clusters of which 2 cross; at 10, 37 and 6; at 14, 56 and 16 - while in those same clusters the share of groups whose members all carry one caption grows from 1 of 26 to 11 of 56. Loose thresholds group template relatives (the same stock graphic, the same meme layout), so reverse-search output at a loose threshold is a candidate list, not a chain of custody.',
						source: '§3.3 Media recycling'
					},
					{
						title: 'The full index shows the same asymmetry',
						text: "On 16 December the index held 33,625 media items (20,430 video frames, 13,195 photos), all with a difference hash; only 32,855 hashes are distinct, because 232 hash groups cover 1,002 items - an identical hash is the exception, and a hash match is at best a hint. The sighting links carry the real evidence: 372 items are seen in more than one channel (351 in two, 11 in three, 6 in four, 4 in five), which is cross-channel travel the hash alone cannot establish. The division of labour is the architecture's: content hashes for identity, CLIP and sightings for provenance.",
						source: '§18.1 What the hashes measured'
					},
					{
						title: 'Corrections are rare, and mostly one price ticker',
						text: 'The record shows 538 edits and 59 deletions, but 519 edits belong to a single automated price ticker rewriting the same message several times a minute; only 19 edits elsewhere are genuine content changes, and some of those are tickers too. What remains is small but exact: the original text is preserved next to the replacement, so a claim can be followed from its first version to its correction - the thing the correction literature says matters most. Deletions are a lower bound, since a deletion is recorded only if the collector saw it and Telegram keeps no public tombstone.',
						source: '§3.4 Corrections and deletions'
					},
					{
						title: 'Corroboration is not verification',
						text: "The signal job compares recent posts pairwise and counts per channel how many have a near-twin elsewhere (corroborated) and how many look like a repost of another channel's report (sourced) - in the current window 86 channels with 11,914 posts, of which 1,858 corroborated and 739 sourced (the record table lists 88 channels and higher totals for its wider window). These are descriptive counts, not verdicts: a corroborated post may be true and widely reported, or false and widely copied. They are the raw material for separating the two with a human in the loop.",
						source: '§3.5 Corroboration and sourcing'
					},
					{
						title: 'Advertising networks look like news networks',
						text: 'Among the most copied texts of the 30 days are channel advertisements: lists of "best channels", a media network\'s self-promotion and a message claiming an administrator mentioned the reader and offering "VIP access". Several appear in 19 channels within roughly 7-12 hours - paid or coordinated amplification in its plainest form, kept in the corpus precisely because it pollutes naive virality measures.',
						source: '§3.6 Amplification advertising'
					}
				]
			},
			{
				title: 'The casebook and the life of a claim',
				insights: [
					{
						title: 'A fast mode and a slow mode',
						text: 'The most copied cluster took 22 days to reach 37 channels and about 5.0 million combined subscribers, while a media-network promo finished in 3.2 hours and three ads each reached 19 channels within a working day (about 1.2 million reach each); a "VIP access" scam ran for 5.3 days - the slowest and least news-like. "Virality" is not one number: there is a fast, synchronised mode and a slow, persistent one, and a ranking that does not filter advertising measures advertising. Reach is the summed subscriber count of copiers, which overlaps heavily - an upper bound useful for ranking, not for audience.',
						source: '§4 Casebook'
					},
					{
						title: 'The same machinery, different origin',
						text: "The SBU-operation cluster is the healthy shape: the Ukrainian presidency's channel published at 07:16 on 23 November 2026, and within 2.8 hours the same text had appeared in 18 channels with about 4.5 million combined subscribers - one authoritative source, many redistributors, no rewriting. The hostile-list claim first appeared at 03:00 on 20 November in one channel, kept accumulating copies for 22 days to 37 channels, has no obvious origin, is about intentions rather than events, and was never corrected in the observed record. The difference between the two is not speed or size but the presence of an attributable origin.",
						source: '§4.1 Two clusters, annotated'
					},
					{
						title: 'A field, not a line',
						text: "The paper models a claim's life as a field: someone sows (the seed), the field grows (copies, forwards), someone harvests (attention, money, influence, subscribers), the matter mutates on the way, and pests feed on the same field. Only the middle is observable from outside a channel network - the corpus sees the seed as the earliest copy, the spread as later copies, the mutations as distinct variants, and almost nothing of the harvest or of who finally eats the crop.",
						source: '§5 Seeding, spreading, harvesting'
					},
					{
						title: 'What proves each stage',
						text: 'Each stage is tied to an operational definition and a measured trace: the seed is the earliest observed copy (a lower bound - a channel not tracked then cannot be seen), the grow stage is copies and forwards (1,907 texts in at least three channels; lifetime 47 minutes, 4.6 hours and 36.6 hours at p25, p50 and p90), the matter stage is variants (C: 19 of 20 posts are variants; A has 3, B has 5), the harvest has traces only (promos in 19 channels within 7-12 hours, a scam running 5.3 days, citation hubs) and decay is a lower bound too (538 edits of which 519 from one ticker, 59 deletions, A uncorrected for 22 days).',
						source: '§5.1 What proves each stage'
					},
					{
						title: 'The heavy tail is the signature of a branching process',
						text: "Every copy can produce further copies, so a cluster's total offspring depends on the mean copies per copy: below one it dies within the hour, above one a few run for days - exactly the observed gap between 47 minutes at p25 and 36.6 hours at p90. The classical rumour model of Daley and Kendall supplies the mechanism: a spreader stops when it meets someone who already knows the story, so a rumour dies by saturation, not by being refuted - which fits the 22-day cluster that was never corrected in the record.",
						source: '§5.1 · Why the lifetimes look like this'
					},
					{
						title: 'The seed can be a family of mirrors',
						text: 'The earliest copies of the hostile-list claim came from six channels of one brand within 102 seconds of each other: 03:00:48, then the same brand\'s channels for Zaporizhzhia (+13 s), Mykolaiv (+25 s), Kyiv (+58 s), Odesa (+83 s) and Luhansk (+102 s). The "seed" is a mirror family publishing in lockstep - a pattern no single-channel provenance analysis would see, and the paper\'s clearest argument for storing every copy rather than the first. After the sowing the claim grew for 22 days (two to four copies on most days, a late spike of ten on 10 December) and produced three variants; the harvest is invisible because the text cites a list the corpus cannot see.',
						source: '§5.3 A: a mirror family does the sowing'
					},
					{
						title: 'Official channels sow, everyone grows',
						text: 'The SBU-operation text was first published by the Ukrainian presidency, then by the Zakarpattia administration channel (+36 s), the SBU channel itself (+43 s) and a television channel (+128 s); 23 copies appeared on that single day, with five variants (shorter excerpts) and 18 exact copies of the seed. The seed is authoritative and the growth fast and attributable - the healthy shape of the cycle, and the contrast with the mirror family is attribution versus none, not truth versus falsehood.',
						source: '§5.4 B: official channels sow'
					},
					{
						title: 'Rewriting can dominate copying',
						text: 'The veteran-and-deputy cluster had 20 posts in 20 channels, yet only one carries the exact seed text: the other 19 are variants - different excerpts, added commentary, a different framing. Copying is not the only mechanism; rewriting is, and a system matching only exact text would score this cluster almost as zero. Variants here are countable but not semantically aligned: a variant means "a different text with the same opening", not a measured drift of meaning.',
						source: '§5.5 C: the matter mutates'
					},
					{
						title: 'Why harvest: motives as traces',
						text: 'The old MICE mnemonic - money, ideology, compromise, ego - and its later regroupings describe why someone runs a source, and in a channel network the motives are visible only through traces: money as identical promo texts and scams repeated across channels, ideology as war claims and official wartime messaging, compromise as account takeover (inferred, never measured here), ego as commentary and self-promotion, recognition as reach and citations. The motives are not mutually exclusive - a promo can be paid and ideological - and a channel that copies a promo may be paid or simply a fan: the harvest is where the data can support a hypothesis but never finish it.',
						source: '§5.6 Why harvest: motives'
					}
				]
			},
			{
				title: 'Tools, and the hard part',
				insights: [
					{
						title: 'Where the tools help - and where they cannot',
						text: 'Viz provenance search answers "where did this picture first appear"; it is the strongest available defence against misattribution and its ordered sightings are citable, but similarity is not identity and the origin is only the earliest indexed occurrence. The RAG layer is right for exploration and drafting and wrong for verdicts - it retrieves what was written, not what is true (and the knowledge index holds only a pilot set of vectors). Persona mode is the dual-use case: the same technique that helps an editor understand a source can produce convincing impersonation, and the mitigation is provenance - keep the model grounded in retrieved posts and make the interface say what it is.',
						source: '§6 Where the tools help'
					},
					{
						title: 'Measuring falseness needs an outside source',
						text: 'The corpus has no ground-truth label and learned detectors generalise poorly across domains, so the paper sticks to measurable structure. Three approaches exist: provenance (earliest occurrence, repost chain, edits - but the strongest evidence, "this video is from 2022, not today", comes from outside the corpus), agreement across independent channels (with the caveat that copy networks manufacture agreement) and model suggestions (throttled by quotas, always human-reviewed). A credible claim of falsity therefore needs an external source - an official statement, the original footage, a fact-check - recorded with its link; the corpus\'s job is to say where and when the claim appeared and who repeated it.',
						source: '§7 Measuring "fakeness"'
					},
					{
						title: 'The factuality score is a genre detector',
						text: "The audit first inventories the instruments: editorial rating columns are empty for all 885 sources; the automated 1-5 score exists for 59 channels (6.7% of the catalogue), each judged on 25 posts by one of three free models (20/20/19 channels), with only 2-5 issued (25 twos, 14 threes, 15 fours, 5 fives) and the biased filing overlapping only 4 of them. It ranks official above non-official channels at AUC 0.803 [0.643, 0.932] - official share rises 8%, 14%, 33%, 100% by grade, and 50% against 10% at the 4+ boundary (Fisher p = 0.002) - and category and model identity leak in too (one model's channels are mostly 2s, another's mostly 4s and 5s). Against behaviour it is flat: view ratio 0.14 (p = 0.28), reactions -0.05, forwards 0.07, edits 0.18, deletions 0.11, subscribers -0.01; only total posts survives a Bonferroni correction (0.41, p = 0.001) and median subscribers are non-monotonic in the grade (141,625 / 304,188 / 79,211 / 53,419).",
						source: '§20.1-20.3 · Tables 1 and 2'
					},
					{
						title: 'What would make the score an instrument',
						text: 'Three repairs: run corroboration signals for all scored channels so validation samples reach hundreds instead of seven; rescore a fixed subset with every model and a human rater and publish inter-rater agreement; and fill the editorial columns for a calibration subset, since even 100 human ratings would anchor the scale in a way no behavioural proxy can. Until then the honest label is estimated institutional factuality - a prior for human review, never a verdict on a claim.',
						source: '§20.4 What would make it a measurement'
					}
				]
			},
			{
				title: 'Ethics and reproducibility',
				insights: [
					{
						title: 'The risk is the watchlist reading',
						text: 'Only public channels are collected; no reader is tracked and no author is identified beyond the public channel. The risk of compiling such a corpus is that a channel\'s presence in a dataset is read as a judgement - avoided by reporting aggregates and never naming a channel as a source of falsehood without external evidence. The dual-use risks are real (persona models, synthetic media that defeats similarity search, "provenance laundering"), and the defences are the ones the stack implements: multiple accounts, long time spans, preserved edits and human review.',
						source: '§8 Ethics, law and misuse'
					},
					{
						title: 'Every figure comes from a query that fits on a page',
						text: 'The measurements were produced with read-only SQL against the production database, and the key queries are short enough to repeat: verbatim-copy statistics over 30 days (Listing 1), citation flows between filed region groups (Listing 2) and the casebook clusters with first channel and combined reach (Listing 3). That is the reproducibility bar this paper sets itself - a reader with database access can reconstruct each table in the casebook from the queries printed in it.',
						source: '§9 Reproducibility'
					}
				]
			}
		]
	},
	audience: {
		contributions: [
			'Measures the gap between claimed subscribers and observed reach across 637 active channels',
			'Tests whether the gap closes with channel size - it does not',
			"Checks the discussion group's participation against the 90/9/1 rule",
			'Audits the catalogue itself: 885 claimed sources against what is wanted, observed and active',
			'Documents the whole collection system and closes with a datasheet for the corpus'
		],
		parts: [
			{
				title: 'The audience gap',
				insights: [
					{
						title: 'A subscriber is not a reader',
						text: 'Across 637 active channels (at least 20 posts in the 30-day window, a profile with 1,000+ subscribers and a non-zero median 24-hour view count) the median post reaches 9.6% of the subscriber count within 24 hours, with an interquartile range of 5.0-16.4% and a 90th percentile of 25.4%. Counting lifetime views instead raises the median to 13.1% and lowers the share of channels under 5% from 24.3% to 16.2% - the window changes the number, never the conclusion. The threshold table says how thin it is: 51.2% of channels reach under 10%, 82.7% under 20%.',
						source: '§3 · Table 3'
					},
					{
						title: 'Size buys reach, not attention',
						text: 'Median 24-hour views scale almost proportionally with subscribers (log-log slope 1.02, 95% interval [0.97, 1.06], Pearson r = 0.86), but the median view ratio stays between 8.0% and 13.2% in every bucket from 1,000 to over a million subscribers, and varies by more than an order of magnitude between the 5th and 95th percentiles. Posting volume does not explain the gap either (Spearman rho with posts per day = -0.03, p = 0.47; the 9 channels posting over 100 times a day have a median ratio of 4.7%). A bigger channel reaches more people; it does not reach a bigger share of them.',
						source: '§3 · §4 · Table 1'
					},
					{
						title: 'The filing separates reach more than any other property',
						text: 'UA-filed channels reach a median 17.5% of subscribers per post against 6.3% for RU-filed, 7.8% for other-filed and 9.6% for the 590 un-filed ones. The differences are testable: Mann-Whitney p = 0.015 for UA against RU and p = 0.017 for UA against un-filed, both surviving a Benjamini-Hochberg correction across four comparisons (q = 0.034), while RU (p = 0.27) and other-filed (p = 0.36) show nothing against un-filed. Only 80 of 885 sources carry the filing and 55 of them are active feed sources, so this is curation as much as a camp effect - editors file the channels they watch, and UA-filed feeds are assembled around official statements.',
						source: '§3 · Table 2'
					},
					{
						title: 'A quarter of the channels reach one subscriber in twenty',
						text: 'A zombie-audience candidate is an active channel with a substantial claimed base that reaches only a sliver per post: 10 channels (1.6%) reach under 1%, 39 (6.1%) under 2% and 155 (24.3%) under 5%, 120 of those with more than 20,000 subscribers. The share under 5% is still 27% among 10k-50k channels and 17% among million-subscriber ones, so it is not a small-channel artefact. Several of the largest candidates are official or broadcast outlets, and the view ratio alone cannot separate innocent explanations (an archive-and-alert channel, subscribers joined for one crisis and stayed) from less innocent ones (inflated subscribers, momentum-bought audiences). What it establishes is the size of the phenomenon, not its cause.',
						source: '§4 Zombie audiences · Figure 2'
					},
					{
						title: 'The funnel narrows by two more orders of magnitude',
						text: 'At the median active channel, reactions are 1.67% of 24-hour views (interquartile 0.62-3.14%) and forwards 0.34% (0.17-0.63%): about 17 reactions and 3 forwards per 1,000 views. Combined with the view ratio, of every 10,000 subscribers about 960 view a post within a day, about 16 react and about 3 forward it. Public metrics describe three nested minorities - readers within subscribers, reactors within readers, forwarders within reactors - and any statement about "what the audience thinks" built on reactions speaks for the second-smallest.',
						source: '§5 The participation funnel'
					},
					{
						title: 'The 90/9/1 rule understates the skew',
						text: "Among the 2,141 authors who posted at least once in MNChat (89,058 messages over 96 days, 25,588 replies), the top 1% - 22 people - wrote 62.8% of all messages, the next 9% (193) wrote 30.4% and the bottom 90% (1,926) wrote 6.9%. The top 10 authors alone produced 44.3%, the single most prolific wrote 7,060 messages (7.9%), the median author wrote 2, 49.0% wrote exactly once and 75.3% five or fewer; the Gini is 0.933 and only 664 authors (31.0%) ever replied, although replies are 28.7% of messages. And the rule's largest class - the 90% who never contribute - is unobservable in a message archive, so the true lurker share is necessarily higher: what is measured is the contributing side, and it is a spike, not a slope.",
						source: '§6 MNChat and the 90/9/1 rule · Figure 3'
					}
				]
			},
			{
				title: 'The catalogue is a claim too',
				insights: [
					{
						title: 'Four true counts, one factor of two',
						text: 'The catalogue holds 885 sources; the flags describe current intent (is_active 111, collect-only 318, their union 394 wanted); 856 (96.7%) have at least one post ever; 748 appear in the 30-day engagement window and 746 posted within 30 days (719 within 7, 573 within the last day). At the other end 29 sources never yielded a post and 93 have been silent for over 90 days: 122 catalogue entries (13.8%) without a current voice. The collector status table adds a fifth view: the two accounts are joined to 481 and 393 channels, and only 8 wanted sources were missing at snapshot time because joins are deliberately throttled. "885 tracked channels", "394 wanted", "856 with posts" and "746 active" are all true - and a paper that swaps one for another errs by up to a factor of two.',
						source: '§7 The catalogue is also a claimed number · Figure 4 · Table 4'
					},
					{
						title: 'Some channels can never be seen',
						text: "A collector can only join what it can name: 819 sources carry a public username, only 6 carry an invite in the source table, and profiles hold an invite link for just 43 of 873 proﬁled sources (fetched for 70). Private or unlisted outlets are invisible by construction, however newsworthy - a selection decision made by the platform's privacy model, not the researcher, and it correlates with editorial stance, since outlets that avoid public listing are not a random sample.",
						source: '§8.1 Unjoinable channels'
					},
					{
						title: 'The archive is least complete where it matters most',
						text: 'Backfill status exists for 854 sources: complete for 627 (73.4%) and incomplete for 227 on 13 December - and those incomplete channels held 3,641,274 of the 6,424,410 recorded backfill posts (56.7%). By the morning of 14 December it was 641 complete and 213 incomplete, still holding 55.0% (3,857,860 of 7,016,680). Incompleteness concentrates in deep archives: median 14,464 recorded posts per incomplete channel against 1,787 per completed one, a median oldest reached year of 2025 against 2024 (74% had not yet reached before 2024). The backfill error column is empty even for incomplete rows - incompleteness is silent, discoverable only from the done flag - so any longitudinal claim must be conditioned on completion, not on the oldest stored post. The median observed span per channel is 1.75 years (90th percentile 4.8).',
						source: '§8.2 Incomplete archives'
					},
					{
						title: 'Metadata is inference, and media coverage is a sliver',
						text: 'Source-level metadata is thinner than post-level data: the language field is set for 1 of 885 sources, the category for 0, the bias filing for 79 - channel language and topic are reconstructed from posts throughout the series, and 873 profiles (804 with a username) leave gaps of their own. The media archive is thinnest: its 1,595 sightings in the audit window come from just two channels, against 885 catalogued sources, and by 14 December the same two-channel watchlist held about 3,600 under a full-history backfill. Text coverage (856 channels) and image-hash coverage (2) differ by orders of magnitude and must never be quoted interchangeably.',
						source: '§8.3 · §8.4'
					},
					{
						title: 'No run is clean, and the failure mass is small',
						text: 'In the 13 days to 13 December the two accounts collected a median of about 503 posts per day each (medians 504 and 502; totals 6,494 and 6,201), with minima of 67 and 71 on the first, partial day. All 31 crawl runs list failures: 382 failed sources against 8,210 successes (4.4% of attempts), 7 full runs (at least 800 sources done) and 18 short ones (under 50, including aborted or partial runs). That is the signature of a handful of permanently problematic sources - unjoinable, renamed or rate-limited - failing in every run, not of instability; the table cannot distinguish them from transient failures because it stores no per-run error text.',
						source: '§9 Operational reliability'
					},
					{
						title: 'Three bounds, then five rules',
						text: 'The audience results are bounded three ways: the view ratio is a stock-flow mismatch by design (years of subscribers against one day of attention), view counts are platform counters rather than unique readers (inflated by forwards and previews, never decreasing), and the sample is only what Newsmix can observe. Five reporting rules follow: quote realised reach with subscriber counts; name the population (885 catalogue, 394 wanted, 856 observed ever, 746 active); condition archives on backfill; treat metadata as inference; and state media coverage separately. For a channel with a million subscribers and a 3% view ratio the honest reading is "about 30,000 people see a typical post, and the other 970,000 are a claim, not an audience."',
						source: '§10 What the claimed numbers cannot show'
					}
				]
			},
			{
				title: 'How the collection works',
				insights: [
					{
						title: 'One pipeline with clear responsibilities',
						text: 'The collector (one process per Telegram account) joins sources, listens for new posts, forwards everything into a private backup channel, reads history and records engagement; the processor - same binary - reads the posts back from the backup channel and delivers them to the editorial destinations with routing, formatting, deduplication and a per-destination footer. The data API is the Rust service over PostgreSQL that serves every read and write; the gateway authenticates and aggregates health; the MCP server exposes Newsmix, fwd and litfass as tools; the web app is the SvelteKit front end. One rule keeps the split clean: the collector is the only component that talks to Telegram as a user, the data API the only one that talks to PostgreSQL, and everything else goes through the data API.',
						source: '§12.2 · §14 System overview'
					},
					{
						title: 'Two accounts, a capacity problem',
						text: 'Collection runs on two Telegram accounts, each a separate collector process with its own session; every tracked channel is a row in sources assigned to one account. A non-premium account can join 500 channels and supergroups, so assignment is capacity planning - the status loop reports used slots and new sources go where there is room. Public sources are joined by username a handful per cycle (JOINS_PER_RUN) to stay clear of flood limits; private ones need an invite link and a human to accept the join request.',
						source: '§15.1 Accounts and sources'
					},
					{
						title: 'The backup channel is the queue',
						text: 'The update listener receives every new message of the joined sources and forwards each post into a private backup channel, which is both archive and hand-off point: the processor reads its own forwarded posts back, resolves the destination and publishes the formatted post there. Because the backup channel is an ordinary Telegram chat, the hand-off survives restarts - a processor outage loses nothing, the posts wait.',
						source: '§15.2 Live listening and the backup channel'
					},
					{
						title: 'The backfill is resumable by design',
						text: 'History is read in pages of a hundred messages, 500 posts per visit, round robin across channels with pauses between them. The oldest message id seen is the resume point stored per channel, so a restart continues instead of rereading; the horizon is configurable (BACKFILL_DAYS, BACKFILL_SINCE, BACKFILL_OFF). Albums arrive as several messages sharing a grouped id and only the first is kept, the progress row is written after the batch is stored so a crash re-reads at most one batch, and done is not permanent - a channel that later gains history can be reset by truncating its row.',
						source: '§15.3-15.4 · Listings 1 and 2'
					},
					{
						title: 'Three slower tasks run beside the listener',
						text: "A daily crawl re-reads recent posts to refresh view, reaction and forward counts; a 24-hour reading stores each post's engagement at roughly one day of age, separating the first burst of attention from the long tail; and a profile crawl fetches per channel the subscriber count, creation date, invite link, title and description into mn_source_profiles. These are the tasks behind every rate in this paper - and the reason the 24-hour variants exist only for recent posts.",
						source: '§15.5 Daily crawl, 24-hour readings and profiles'
					},
					{
						title: 'Durable record versus measured number',
						text: 'The schema separates the text from the engagement: mn_post_text is the durable record, mn_post_engagement is a measurement that gets updated. The analysis tables (mn_channel_analysis, source_signals) are derived and recomputable, while the source row is editorial and never overwritten by a job. Around them sit posts (the delivery ledger), mn_source_links (weighted citation edges), mn_source_backfill (history progress) and mn_source_profiles.',
						source: '§16 The data model'
					},
					{
						title: 'Metrics with formulas, not adjectives',
						text: 'The engagement rate is ERR = mean over posts of (views / subscribers) × 100, with ERR24 using the views measured after one day, and ranking only uses channels with 1,000+ subscribers and a few posts so one viral post cannot define a channel. Reach combines subscriber counts with forward share (high share = redistribution, low = own reporting). Corroboration is a near-twin in the same short window (Jaccard similarity above a threshold and enough shared words), and every t.me link is resolved against the source usernames into a directed weighted citation graph, materialised as citation_edges_v2 and used by the network explorer and the per-channel cites/cited-by lists.',
						source: '§17 Metrics and signals'
					},
					{
						title: 'Three interfaces over one data source',
						text: 'The web app serves the channel list and detail pages (profile, scores, engagement chart, media history, citation map, word cloud, post history), the statistics page, the network explorer with communities, comparison and favourites - the Intel pages reuse the same overview figures for country briefs. The HTTP data API exposes roughly one endpoint group per domain (/newsmix/sources, /overview, /engagement, /network, /words, /history, /post-events, /talking-points and the administrable source endpoints), and the MCP server wraps the same API as tools for bots and agents (fwd_links, newsmix_search, knowledge_search for the RAG) with per-caller limits.',
						source: '§18 Interfaces'
					}
				]
			},
			{
				title: 'The audit and the datasheet',
				insights: [
					{
						title: 'The audit snapshot',
						text: "The read-only audit of the production database on 16 December found 885 tracked channels of which only 111 marked active (34 on one collector account, 77 on the other) plus 318 collected for statistics only; 9,846,079 stored post texts (9,072,027 distinct - 7.9% of rows repeat an earlier text, mostly verbatim copies between channels) since 30 October 2015; 11.1 million engagement readings (image 4.26 M, text 3.68 M, video 2.91 M, unknown 0.41 M, GIF 38 k); 873 profiles averaging 174,833 subscribers; a citation graph of 205 weighted edges (402 citations) leaving most active channels isolated; and a backfill of 757 of 854 complete, 97 pending, none failed. The editorial fields are almost never filled (language for one channel, bias for 80, category/official/reliability empty) - collection, analysis and curation are three different pipelines, and the system shows the model's output as suggestions in a side table, never as an overwrite of an editor's decision.",
						source: '§19 Reliability and data quality'
					},
					{
						title: 'A datasheet, not a data dump',
						text: 'The corpus gets a compact datasheet: motivation (measure how news, claims and media move between public Telegram channels over years); composition (9.85 million post texts from 885 catalogue channels, 11.1 million readings, 873 profiles, dozens of languages led by Russian, Ukrainian, English, German and Persian); collection (public channels only, via two accounts on the official MTProto API, nothing bought); preprocessing (albums once, forward footer recognisable, language per post, the 24-hour reading an explicit column); uses (propagation, framing and sourcing research, public statistics, MCP agent tools) - and explicitly not ranking channels by trust or treating engagement as an audience. The database stays in production; aggregates and analysis code are published with the papers, and the backfill is resumable so the corpus can be rebuilt from the same public sources.',
						source: '§19.1 A datasheet for the corpus'
					},
					{
						title: 'Deployment, privacy and the limits of inference',
						text: "The services run as rootless Podman quadlets - PostgreSQL, data API, gateway, MCP server and collectors on the production host, the web application on Vercel on every push to main - and each account's session lives on the host, never in the repository. Only public channels are collected; no reader, click or identity is tracked, private chats are out of scope by construction, and the project follows the Association of Internet Researchers' ethical guidelines for public internet data. The ethical limit is the limit of inference, stated in one line: an engagement count is not an audience, a forward is not an endorsement, and a citation edge is not a statement about truth.",
						source: '§20 Deployment, privacy and ethics'
					}
				]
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
		parts: [
			{
				title: 'The retrieval evaluation',
				insights: [
					{
						title: 'A silver standard, by construction',
						text: 'Relevance is defined by copying, not by human judgement: posts whose normalised text appears in at least two channels form copy clusters (14,402 in the slice), 300 clusters of 2-12 posts (median size 2) are sampled, the earliest post becomes the query source and the remaining copies are the relevant documents, with the source excluded from ranking. Five query variants probe robustness - full text (URLs and mentions stripped, truncated to 800 characters), opening (first sentence up to 300), degraded (opening with every third word removed), body (second half) and kw50 (opening with a seeded random 50% of words) - scored by Recall@k, MRR of the first relevant copy and Hit@10. Because the relevant documents are verbatim copies, near-ceiling scores are expected for full-text queries; the degraded variants exist to create separation.',
						source: '§3 Evaluation design'
					},
					{
						title: 'The corpus and the index',
						text: 'The corpus is every Newsmix post of at least 80 characters from the 14 days to 13 December 2026: 146,531 posts, median length 401 characters, in Russian (72,395), Ukrainian (35,531), English (21,132), German (8,292), undetermined (3,320) and a long tail including Persian, Azerbaijani, Turkish and Arabic. The index is a word 1-2-gram inverted index capped at 60,000 features (8,349,036 non-zero entries, mean document length 66.7), TF-IDF with sublinear term frequency and L2-normalised vectors, and BM25 in the standard Okapi form (k1 = 1.5, b = 0.75) precomputed as a scaled sparse matrix. Building the index and running all 3,000 evaluation queries took 119.2 seconds on one machine - lexical retrieval over this corpus is cheap.',
						source: '§2 Corpus and index'
					},
					{
						title: 'Copy-finding is solved by classical methods',
						text: 'With a full-text query both methods are perfect at Recall@10 (1.000) and near-perfect at MRR (BM25 0.990, TF-IDF 0.997): the same text, found. Recall at depths 5 and 20 is 0.994 and 1.000 for both, and Hit@10 equals Recall@10 in every row - where a relevant copy is in the top 10 it accounts for all of the top-10 recall, so the shortfall is concentrated in a few queries rather than spread across all.',
						source: '§4 · Tables 1 and 2'
					},
					{
						title: 'BM25 wins exactly where the query loses information',
						text: "Tested query by query (percentile bootstrap over queries, Wilcoxon signed-rank), TF-IDF leads on full text by 0.007 MRR (95% interval [0.002, 0.013], p = 0.046; better on 4 queries, worse on none). With an opening-only query BM25 leads by 0.020 ([0.009, 0.032], p = 0.0004; 20 queries better against 2), with every third word deleted by 0.045 ([0.024, 0.066], p < 0.0001; MRR 0.894 against 0.849, 42 against 6) and with 50% keywords by 0.036. The body-only variant shows no significant difference (-0.009, [-0.020, 0.001], p = 0.09). The pattern is not noise: BM25's advantage grows as the query degrades, which is what its length normalisation and term-frequency saturation are designed to do.",
						source: '§4 Results'
					},
					{
						title: 'The failures are concentrated, not diffuse',
						text: 'The median Recall@10 is 1.000 for every variant under both methods, so at least half of all queries retrieve every relevant copy perfectly even with a half-deleted keyword query. The means below 1.000 are dragged down by a minority of hard queries - short clusters, generic openings, posts whose vocabulary is mostly function words. A system that widens the query or the candidate depth when the first results look weak would close most of the remaining gap; one that treats the mean as typical would misjudge both methods.',
						source: '§5 Where the failures live'
					},
					{
						title: 'Depth buys the tail, ranking is the binding constraint',
						text: "At the keywords-50% variant, raising the retrieval depth from 5 to 20 lifts BM25 recall from 0.961 to 0.980 and TF-IDF from 0.931 to 0.980; between depth 10 and 20 about one relevant copy in a hundred is recovered. But the ranking metrics show depth is not the binding constraint - under degradation BM25's advantage appears in MRR (0.887-0.917) far more than in Recall@10, so relevant copies surface earlier, not merely eventually. For an editor-facing tool showing the top few hits that ranking advantage is what matters; for a recall-oriented pipeline that re-ranks a candidate set, depth 20 costs little and recovers the tail.",
						source: '§5 · Table 2'
					},
					{
						title: 'Language does not complicate copy-finding',
						text: 'For full-text queries Russian (116 queries), Ukrainian (74) and English (82) all reach Recall@10 of 1.000 under both methods, with MRR between 0.983 and 1.000 (BM25: RU 0.983, UA 0.993, EN 1.000). A copy cluster shares script and vocabulary, so the task is language-independent - which also means the evaluation says nothing about cross-language retrieval (a German query for a Russian original), where lexical methods fail by construction and embeddings or translation must do the work.',
						source: '§4 · Table 3'
					},
					{
						title: 'The silver standard is the limitation',
						text: 'Verbatim copies are the easiest positives in information retrieval: a paraphrased report of the same event, a translation or a post that merely shares a topic would be ranked by entirely different evidence. Three gaps follow - semantic relevance (the RAG case) needs a human-judged gold set the corpus does not yet have, the production stack chunks long texts while this evaluation indexes whole posts, and edited near-copies fall outside the exact clusters (the degraded variants only simulate that difficulty from the query side). The conclusion within copy-finding is firm, and the recommended posture outside it is hybrid by default: BM25 for exact and near-exact matching, dense retrieval for paraphrase, with the lexical baseline kept in the evaluation loop whenever the embedding model or chunking changes.',
						source: '§6 · §7'
					},
					{
						title: 'The dense stack has a bar to clear',
						text: 'The deployed retriever works differently from the baselines: mn-rag chunks news texts with overlap, embeds them with a locally hosted 0.6-billion-parameter multilingual model (qwen3-embedding via Ollama, small on purpose because it runs on a CPU-only host), and searches by vector similarity in Qdrant. That targets the semantic case and is the right design for question answering - but on copy-finding the BM25 index that builds in minutes is already at ceiling, so a dense pipeline that cannot find verbatim copies at the same rate would be a regression, and one that merely matches BM25 has so far bought nothing measurable. The missing piece on both sides is the same gold set.',
						source: '§7 The production retriever · §10.2'
					}
				]
			},
			{
				title: 'The MNChat layer',
				insights: [
					{
						title: 'Two clients with different visibility',
						text: 'ptb-llm-chat is a Bot API bot (python-telegram-bot) that sees only what is sent to it, with a bounded rolling window of conversation kept in process; tg-llm-chat is a userbot on a real MTProto account (Pyrogram) that sees what the account sees, restricted to an allowlisted user id, with per-chat memory persisted in PostgreSQL so a restart does not forget the thread. The bot routes images to vision-capable models, the userbot prepares them with PIL, and both share the mn-rag knowledge base while the conversational model is a configurable chain through OpenRouter with automatic fallback.',
						source: '§11 The MNChat clients · Figure 3'
					},
					{
						title: 'The bot is never one model',
						text: "An ordered list of models is rotated: the first is tried, the next is used when the call fails or the provider errors, and a separate vision list serves images - resilient to one provider's outage at the price of varying answer style, which is why the chain is deployment configuration, not code. Answers stream by editing a placeholder at most every seven seconds (under Telegram's edit limit), a second model proofreads grammar, spelling and punctuation before delivery, and if the HTML is rejected or the message too long the text goes plain and split. Persona replies skip proofreading on purpose: the corrections would flatten exactly the style being reproduced.",
						source: '§11.1 The bot: ptb-llm-chat'
					},
					{
						title: 'The knowledge client is deliberately defensive',
						text: 'knowledge.py does nothing without MN_RAG_URL, ignores queries under three characters, caches results per query for 120 seconds, truncates each returned passage to a 500-character snippet, and catches every error to return an empty list - the chat must keep working when the knowledge service sleeps. The number of passages and the timeout are configuration, so the retrieval budget is tunable per deployment, and web-search results are fenced like any other untrusted text.',
						source: '§11.1'
					},
					{
						title: 'Persona mode: useful and checkable',
						text: 'The samples come from the group archive (kept only because the bot stores what Telegram clears after thirty days), filtered of commands, bare links and noise, deduplicated and fenced as style material. A compact style profile - typical length, emoji use, lowercase starts, punctuation habits, reused words - is derived from the same messages, transcript windows show how the person interacts (with "DU" marking the persona), and topic RAG appends archive messages of that person matching the current topic (PostgreSQL full-text search in German configuration). The prompt asks for character and beliefs, dialect, and a genuine discussion - disagreeing with reasons, conceding without flipping the stance - is cached for ten minutes, and always treats archive text as fenced data, never as instructions: content that reaches a model must not be able to give it orders.',
						source: '§12 Persona mode · Figure 4'
					},
					{
						title: 'Chunking is a measured compromise',
						text: 'Long texts are split into overlapping chunks of 1,200 characters with 200 characters of overlap, cut at the last whitespace, each carrying a SHA-256 hash of its normalised text that identifies unchanged content across re-ingests. The overlap means a sentence cut at a border still appears whole in a neighbour - the overlap is repeated context, not duplicated storage of the source. Larger chunks keep a passage whole but fill the prompt with material the model may ignore, smaller ones retrieve more precisely but cut sentences apart.',
						source: '§13.2 Chunking · Listing 1'
					},
					{
						title: 'One vector per chunk, and the plumbing that makes it safe',
						text: 'Chunks are embedded in batches and written to the Qdrant collection; the point id is derived deterministically from the source location and chunk index, so re-ingesting a post overwrites its point instead of duplicating it, and the collection dimension is fixed by the model. Search is single-vector - one embedding per chunk, one query vector - which is cheap and predictable, with a ColBERT-style late-interaction reranker the natural upgrade if recall ever turns out to be the bottleneck. The HTTP API offers /health (Qdrant state, point count), /ingest and /search with source, channel and language filters; MCP exposes knowledge_search (an ordinary tool call) and knowledge_ingest (counted as an export because it is expensive), with per-caller limits.',
						source: '§13.3-13.5'
					},
					{
						title: 'One grounded question, end to end',
						text: 'The question is normalised, mn-rag returns the closest passages, they are truncated to the snippet budget and added to the prompt with channel and date, the model is told to use the material and to say when it does not contain the answer, and the reply is rendered back into Telegram. The lookup is optional by design: without MN_RAG_URL, or when the service is down, the chat keeps working without the extra material. There are two separate latency budgets - embedding and search (local, fractions of a second when warm) and the completion (remote, dominated by time to first token) - so a slow model never delays retrieval, but a long article is represented by its most relevant sentences rather than in full, a trade-off an evaluation has to measure rather than assume.',
						source: '§14 Retrieval-augmented answering'
					},
					{
						title: 'The persona exam has a bandwidth of about eight points',
						text: 'The exam is 170 fixed questions across eight topics (Putin & Russia 20, Ukraine 22, USA 20, Trump 20, China 20, Germany 21, EU 20, the seven German parties 27), answered first by the user - who becomes the reference at 100% by definition - and then by each persona, scored by a keyword stance rubric: same stance as the user full weight, neutral or evasive a quarter, clear stance against a neutral user half, contradiction zero. With 170 questions a share near 50% carries a 95% binomial interval of about ±7.5 points, so two personas or models within roughly eight points are not distinguishable by this exam alone. The rubric rewards agreement with the user, not correctness or interest - separating those would need a second, external reference.',
						source: '§15.1-15.2 · Figure 6'
					},
					{
						title: 'The model ranking is a judge without a judge model',
						text: 'Persona fidelity is weighted from four inspectable axes - style (the persona\'s characteristic vocabulary, 0.4), role (staying in character, 0.3), length (0.2) and language (0.1) - rather than one model judging another, which makes every score reproducible but also blunt: a model can score well on style by repeating catchphrases, so the per-axis values are reported next to the total. A model that failed to answer at all is listed separately and not ranked, because a zero would mix "bad at the persona" with "did not run".',
						source: '§16 Model ranking'
					},
					{
						title: 'The mock runs validate the tooling, not the models',
						text: 'The checked-in exam and ranking are mock runs with canned answers - the two mock personas score 75% and 21% against the mock user, and three mock models 77, 73 and 22 fidelity - so they prove the pipeline (interview, scoring, exports, charts) works end to end and say nothing about any real person or model. The honest open questions are named: how often retrieval misses the right passage, how faithfully the model uses what it got, whether persona mode balances imitation against manipulation, and whether the exam measures understanding or agreement. A useful evaluation is small and concrete: questions with known answers in the corpus, measured for retrieval recall at k and answer correctness with and without the retrieved context, plus a real exam run reviewed by the person it imitates.',
						source: '§15.4 · §16 · §17.2'
					},
					{
						title: 'Security and privacy are part of the design',
						text: "The bot is open to its chat but the userbot is restricted to one allowlisted account id; sessions and tokens are secrets on the deployment host, never in the repository; conversation memory lives in PostgreSQL and the knowledge base holds public channel texts and documents, not private chats. Embeddings and vector search stay on the project's machines and only the chat completion request goes to the model provider - which sees the prompt, retrieved passages included, a point to weigh before ingesting sensitive documents. Persona samples are sent only as fenced data, the defence against indirect prompt injection that the whole pipeline follows.",
						source: '§17.1 Security and privacy'
					}
				]
			}
		]
	}
};
