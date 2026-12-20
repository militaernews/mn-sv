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
				title: 'Reading framing on Telegram',
				insights: [
					{
						title: 'A frame is a choice',
						text: "Framing research treats a news post as a set of choices - which event to report, which country to put first, which words to quote, whether to hedge or to shout - and Entman defines framing as selecting and highlighting aspects of a perceived reality to promote a problem definition, causal interpretation, moral evaluation or treatment recommendation. Gamson and Modigliani describe the result as an interpretive package of condensing symbols, and Scheufele's process model links frame building, frame setting, audience processing and outcomes. Telegram is an unusually clean observation point: posts are broadcast, the channel is public, and views, reactions and forwards are stored next to the text. The paper measures only the textual residue of frame building and setting - it does not observe what readers understood.",
						source: '§1 Introduction · §2.1 Framing'
					},
					{
						title: 'Episodic by construction, no frame coding',
						text: "Iyengar separates episodic framing (a concrete event or case) from thematic framing (context, background, causes), and a Telegram caption with a flag, an event and a source sentence is overwhelmingly episodic - which bounds what a reader can take from it. Semetko and Valkenburg's five-frame typology - attribution of responsibility, human interest, conflict, morality, economic consequences - is the standard instrument for coding frames manually. This paper does not code frames: its markers map onto some of them, such as attribution and conflict, and the audit is only a step toward knowing how well they do.",
						source: '§2.1 Framing'
					},
					{
						title: 'News values predict the flag distribution',
						text: "Galtung and Ruge's twelve news factors - proximity, negativity, elite nations, continuity and the rest - predict a focus on conflict and on a handful of powerful countries, and Harcup and O'Neill keep the framework alive for contemporary news. The channel studied here is effectively a one-channel foreign-news desk, and its flag distribution is exactly what those factors predict. The United States (3,046), Russia (3,010), Ukraine (2,573), Israel (2,358), Germany (1,520) and Iran (1,520) dominate, followed by Syria, Turkey and China.",
						source: '§2.2 News values · §6'
					},
					{
						title: 'Reactions and forwards are two behaviours',
						text: 'The engagement literature mostly studies sharing: Berger and Milkman find emotional content spreads more and that practically useful news is shared more than surprising news; Brady and colleagues find moral-emotional language increases diffusion within ideological networks; Stieglitz and Dang-Xuan find sentiment effects in microblogs. This paper measures reactions and forwards separately and finds they point in opposite directions for some markers. That fits the reading that they are different behaviours - a reaction is cheap approval, a forward carries the message to another audience.',
						source: '§2.3 Engagement'
					},
					{
						title: 'Spread is not truth',
						text: 'Vosoughi, Roy and Aral find that false news spreads farther and faster than true news on Twitter; Lazer and colleagues chart the science around fake news and its limits; Pennycook and Rand review the psychology of belief; Zhou and Zafarani and Zubiaga and colleagues survey detection and rumour resolution. The recurring lesson is that propagation says what an audience did with a claim, not what the claim is worth. The paper applies the same standard to its own reaction and forward counts.',
						source: '§2.3 Engagement'
					},
					{
						title: 'Why one channel for six years',
						text: "Most Telegram datasets are cross-sectional windows, even as Telegram research has grown around the Russia-Ukraine war - multilingual flows between Russian media outlets and Telegram, Kremlin-related communication, conspiracy forwarding spheres, a German misinformation dataset, the information war over Ukraine. What is still rare is longitudinal, single-channel measurement with public engagement data. Six years of one channel with its complete text and engagement is the paper's contribution, and its limits - one channel, one country's language, engagement visible to the collector - are the price of that depth.",
						source: '§2.5 Telegram and the war corpus'
					}
				]
			},
			{
				title: 'The record: what was collected',
				insights: [
					{
						title: 'A census of the collector, not the channel',
						text: 'The channel record spans 29 August 2020 to 15 December 2026 with 25,566 stored posts, of which 24,986 are German; the remaining 580 are other or undetected, among them und 486, en 55, nl 16 and af 15. It is a census of what the collector stored, not of what was ever posted: deleted posts that were never observed are absent, and the earliest years may be incomplete because the channel was tracked later. Posts arriving in albums are stored once, so a photo album counts as one post, and 1,281 stored posts carry a forward header. Both tables are read-only from the production databases, joined with the latest engagement reading (views, reactions, forwards, media kind).',
						source: '§3 Data · §3.1'
					},
					{
						title: 'Every engagement figure is a lifetime reading',
						text: "The 24-hour engagement fields exist only for recently observed posts - on 14 December 2026 for 27.2% of the trailing 30 days' engagement rows and for none of the older ones. A six-year series can therefore only be built on lifetime counts, and every engagement number in the paper is a latest (lifetime) reading, none a 24-hour one. A lifetime count keeps growing slowly after the first day, so the newest posts are slightly under-counted relative to older ones, and year-on-year comparisons should be read with that in mind.",
						source: '§3.1 How the channel record is collected'
					},
					{
						title: '266 million views behind the rates',
						text: 'The corpus spans 2,300 days and 25,566 stored posts - a mean of 11.1 posts a day, rising to 16.9 a day over the last year. Summed over the German posts, the channel accumulated 266.0 million lifetime views, 3.87 million reactions and 1.31 million forwards. That stock of attention is what the rates in the audience sections divide by.',
						source: '§3.2 What the posts are'
					},
					{
						title: 'The group record is complete for its window',
						text: "The MNChat group produced 89,058 archived messages from 9 September to 13 December 2026, from 2,141 authors - a count only, since no identities are kept - and 25,587 of the messages carry a reply link. Telegram drops group history after thirty days, so the group bot's archive is the complete record of that window, not a sample of it. Only public channels and the public group are collected, no reader is tracked, and every figure is an aggregate.",
						source: '§3 Data · §4.7 Ethics of measurement'
					}
				]
			},
			{
				title: 'Method: markers, inference and the audit',
				insights: [
					{
						title: 'Markers are lexical proxies, by design',
						text: 'Every German post is reduced to a fixed set of textual features, deliberately simple and reproducible: length; emoji (the lead is the first emoji of the first line); flag lead (a two-letter regional-indicator sequence); quotation (a quotation mark); attribution (laut, nach angaben, zufolge, quelle, berichtet, meldet, gibt an, on word boundaries); hedging (anscheinend, offenbar, angeblich, vermutlich, möglicherweise, wohl, scheint, soll, dürfte, unbestätigt, gerüchte), later split into an epistemic list without soll/sollen/sollte and a modal one; subscribe banner (abonnier*); other call to action (teilt, folgt, unterstützt, spendet, hier klicken); an attack lexicon of a dozen insult or propaganda words; hashtag or mention; and the per-post reaction and forward rates. These are lexical indicators, not semantic judgements - a quotation mark is not a quotation, and soll can be a modal verb. Each is therefore reported with its definition, its prevalence and now its audited precision.',
						source: '§4.1 Textual markers'
					},
					{
						title: 'Intervals and effect sizes, not just p-values',
						text: "For every marker comparison the paper reports the median rate with and without the marker, the difference with a percentile bootstrap interval (2,000 resamples, fixed seed), a two-sided Mann-Whitney test, Cliff's delta as an ordinal effect size, and a Benjamini-Hochberg adjusted q-value across all 18 marker-outcome tests. With n around 25,000 a difference of a thousandth of a percentage point can be significant; the interval and delta say whether it is meaningful. Yearly shares get the same treatment: the Spearman rank correlation of the share against the year, with a permutation p-value over all year orderings (2,000 permutations), which with seven years is cheap and makes no distributional assumption.",
						source: '§4.1 · §4.3 Trend tests'
					},
					{
						title: 'Holding year, length and media kind constant',
						text: 'The markers do not occur at random - quotations cluster in long posts, media kinds differ in length, and the style drifts by year - so a median (quantile) regression of the per-post rate on the markers includes the year, the log length and the media kind as covariates, with coefficients in units per 1,000 views (rate = count / views × 1000). Median regression is used rather than least squares because the rates are heavy-tailed; standard errors are asymptotic, and p-values are unadjusted within the model because the correction is applied in the marginal table. This holds some confounders constant, not all: there is no experiment.',
						source: '§4.2 Holding confounders constant'
					},
					{
						title: 'The audit reads 50 positives per marker',
						text: 'Fifty randomly sampled posts per marker (fixed seed) are read one by one and coded as correct (the marker means what the paper says it indicates) or incorrect (a name, a scare quote, a modal verb, an ordinary verb); precision is the share of correct positives with a Wilson interval. The audit is single-coded and covers positives only: it estimates precision, not recall, and no inter-coder reliability coefficient exists. The one recall question it can answer exactly - whether the call-to-action list catches the house banner - is answered by counting the banner in the corpus directly.',
						source: '§4.4 The audit'
					},
					{
						title: 'Sentiment induced from the corpus itself',
						text: "No sentiment labels and no domain lexicon for war reporting exist, so the lexicon is induced from the corpus following Hamilton and colleagues (without their embedding step): words seen at least 50 times form a symmetric co-occurrence graph over a five-token window (3,088 words, 2.6 million edges), 40 polar seed words (19 positive, 21 negative) are fixed on it, and polarity propagates by random walk with restart (alpha = 0.5), solving (I - alpha P) f = (1 - alpha) y. A post's valence is the mean score of its content words. The lexicon is validated before use: inducing on half the seeds and ranking the other half over 20 splits gives a mean AUC of 0.66 (range 0.42-0.85), and 0.86 on sixteen independent polar words never used as seeds. It ranks words better than it separates them in magnitude, and every sentiment result inherits that weakness.",
						source: '§4.5 Sentiment by lexicon induction'
					},
					{
						title: 'The group measured in the same spirit',
						text: "The group record is measured as message count per day and per month, the share of replies, the distribution of replies per parent, and the Pearson correlation of its daily volume with the channel's, with a bootstrap interval over days. A missing parent - a reply whose target is not in the archive - is a message the archive does not keep, either deleted or a channel post forwarded into the group; where such a parent can be matched to a channel post within one minute of its first reply, the two are treated as the same event. Ethics are part of the method: public channels and the public group only, no reader tracked, no author identities, all figures aggregates.",
						source: '§4.6 The group record · §4.7'
					}
				]
			},
			{
				title: 'The corpus',
				insights: [
					{
						title: 'A short caption, by design',
						text: 'The median German post is 429 characters (55 words); a quarter are 258 characters or fewer and a tenth are 995 or more. The median post has 10,145 lifetime views, with a tenth percentile of 5,909 and a ninetieth of 14,385. A post is short by design - the caption is the unit the linguistic measures see.',
						source: '§5 The corpus'
					},
					{
						title: 'A picture feed with a caption',
						text: 'Most posts carry media: 17,042 images, 7,201 videos, 33 GIFs - and only 710 text-only posts. The channel is therefore a picture feed with a caption, and the caption is what the linguistic measures below actually see. The image itself is not coded in this paper.',
						source: '§5 The corpus'
					},
					{
						title: 'From hundreds to roughly six thousand',
						text: 'Figure 1 counts stored posts per year: 365 in 2020, 1261 in 2021, 2464 in 2022, 3121 in 2023, 5875 in 2024, 6463 in 2025 and 6017 in 2026. The channel grew from a few hundred a year to roughly six thousand over six years and four months. 2020 starts in August and 2026 stops on 15 December, so both edge years are partial and their counts are not directly comparable with the full ones.',
						source: '§5 · Figure 1'
					}
				]
			},
			{
				title: 'What is highlighted, and how it drifted',
				insights: [
					{
						title: 'The first line is an emoji, usually a flag',
						text: 'In 93.6% of German posts an emoji opens the post, and in 88.0% a country flag. The flags are the topic before the topic: the United States (3,046), Russia (3,010), Ukraine (2,573), Israel (2,358), Germany (1,520) and Iran (1,520), then Syria, Turkey and China. The caption then names the event, and the flag has already told the reader which theatre it belongs to.',
						source: '§6 What is highlighted'
					},
					{
						title: 'A definite article, not a speaker',
						text: 'After the leading emoji the most common opening words are die (1,955), der (1,226), EILMELDUNG (958), das (654), ein (493), Trump (395), Russland (369) and in (339) - a definite article followed by a nominal phrase rather than a speaker. Only 0.6% of posts open with a number and none with a quotation mark. Capitalised words appear in the first line of 13.5% of posts, and capital letters are 9.1% of all letters.',
						source: '§6 What is highlighted'
					},
					{
						title: 'Every post is also a pointer',
						text: 'The channel mentions itself in 20,323 posts (81.3%) and the MNChat group in 9,496 (38.0%): a typical post is not only a report but a pointer into the network. The topic tags are the countries the channel reports on - #Russland 5,305 times, #Ukraine 4,981, #USA 4,185, #Israel 3,745, #Iran 2,580, #Deutschland 1,818 - with #Eilmeldung 931 times for the breaking-news frame. Figure 2 puts the hashtag marker at 81.9% of posts and the mention marker at 82.6%.',
						source: '§6 · Figure 2'
					},
					{
						title: 'It reports, it does not ask',
						text: 'Beyond the opening: an exclamation mark in 43.0% of posts, a quotation mark in 32.2%, a source word in 23.2%, a hedge in 18.4% and the subscribe banner in 77.6%. Only 5.0% contain a question mark and 0.0% end with a question. The rare markers are the attack lexicon (0.6%) and other calls to action (2.8%) - the channel reports rather than asks.',
						source: '§6 · Figure 2'
					},
					{
						title: 'A monotone change of register',
						text: 'Mentions and hashtags fall across the years while exclamations and hedges rise. The Spearman correlation of the yearly share with the year is 0.96 for exclamation marks (permutation p = 0.004), -0.96 for mentions (p = 0.002), -1.0 for hashtags (p < 0.004) and 0.86 for source words (p = 0.02). Hedging rises with rho = 0.71 but the permutation test is inconclusive (p = 0.09), and quotation marks show no monotone trend (rho = 0.31, p = 0.52). Concretely: 2.2% of German posts carried an exclamation mark in 2022 and 82.2% in 2025, while mentions fell from 94.3% to 79.4% (67.1% in the partial 2026) and hashtags from 93.1% to 79.5%.',
						source: '§7 Style drift · Figure 3'
					},
					{
						title: 'The yearly table and its partial edges',
						text: "The per-year table gives 361 posts in 2020, 1,246 in 2021, 2,436 in 2022, 3,043 in 2023, 5,600 in 2024, 6,347 in 2025 and 5,953 in 2026 - adding up to 24,986, the number of German posts, while Figure 1's stored-post counts total 25,566. Median views rose from 6,866 (2022) to 11,102 (2024) and were 10,019 in the partial 2026. The median reaction rate jumped from 0.00% in 2020-21 to 1.02% in 2022 and 1.60% in 2025; the early zeros reflect Telegram's reaction feature and its collection, not an audience that refused to react, so per-year reaction rates are only comparable from 2022 on.",
						source: '§7 · the yearly table'
					},
					{
						title: 'A change of house style, not one author',
						text: 'The median post length grew from 335 characters (2023) to 624 (2026). The register moved from a tagged, self-referential bulletin to a longer, louder caption with fewer pointers and more caution, which the paper reads as a change of house style rather than of one author - the same channel, format and measures throughout. Hedge share is the exception to the clean trend: 10.8% in 2020, 13.1% in 2023 and 27.6% in the partial 2026, but its permutation test does not reach significance.',
						source: '§7 Style drift'
					}
				]
			},
			{
				title: 'Audience I: reactions and forwards',
				insights: [
					{
						title: 'Quotation and banner go with reactions',
						text: "Across all German posts the median reaction rate is 1.41% of views and the median forward rate 0.33%, on a median of 10,145 views; the marker table reports, for each marker, the median rates with and without it, the bootstrap interval of the difference and Cliff's delta, with all p-values Mann-Whitney two-sided and corrected across the 18 marker-outcome tests by Benjamini-Hochberg. Quoted posts (n = 8,054) get +0.15 points more reactions [0.12, 0.17] and +0.07 more forwards [0.06, 0.08] (delta 0.10); the subscribe banner (19,398) gets +0.41 reactions [0.37, 0.44] but -0.05 forwards [-0.06, -0.04] (delta 0.09); the flag lead (23,389) trades +0.35 reactions [0.27, 0.42] for -0.10 forwards [-0.13, -0.07], the largest effect size of the markers (delta 0.14). Attribution (5,796) and modal hedging (3,189) show small positive differences on both, epistemic hedging (1,761) loses reactions (-0.08) but gains forwards (+0.04), and the 138 attack-lexicon posts show nothing the sample can resolve (delta 0.01). Every reading is an association, not an effect.",
						source: '§8 · the marker table'
					},
					{
						title: 'Read only where the interval excludes zero',
						text: "Quoted posts get more of both; attribution and epistemic hedging get slightly more forwards (epistemic hedging fewer reactions); the subscribe banner goes with more reactions and fewer forwards; the flag lead trades forwards for reactions. The other-CTA row (705 posts) does not survive correction - the apparent 'calls to action are punished' of an earlier draft was carried by the banner, which is house style, not a call. The 705 posts the CTA list does catch are mostly advertisements and ordinary verbs (Section 9), so even that row measures less than its name.",
						source: '§8 · the marker table'
					},
					{
						title: 'Controls keep the flag split',
						text: 'In the median regression holding year, log length and media kind constant, quotation marks keep +0.51 forwards [0.43, 0.60] and +2.07 reactions [1.80, 2.34] per 1,000 views, and the flag lead keeps its split (-1.25 forwards [-1.40, -1.10], +1.42 reactions [0.93, 1.91]). Attribution keeps its forward advantage (+0.17 [0.08, 0.26]) but loses its reaction edge (+0.13, interval [-0.16, 0.42] crossing zero), and hedging gains forwards (+0.17) without gaining reactions (-0.18). Media kind matters more than any marker: image +1.47 forwards and +3.65 reactions, video +1.84 and +4.17. Longer posts gain forwards (+0.42 per log length) and lose reactions (-1.69), and the call-to-action row is negative on both (-0.38 forwards, -1.76 reactions).',
						source: '§8.1 · Table 1'
					},
					{
						title: 'The year coefficient is a rollout',
						text: 'The year term in the same model is +2.35 reactions [2.26, 2.43] per 1,000 views per year, while the forward year effect is +0.04 [0.02, 0.07] - twenty times smaller. The paper reads the reaction coefficient as the reaction feature rolling out visible in the data, not as an audience that liked more. It is the same caveat as for the per-year reaction rates: the early years predate the feature and its collection.',
						source: '§8.1 · Table 1'
					},
					{
						title: 'Length moves forwards only',
						text: 'Across a twentyfold range of post length the reaction rate is flat (1.26-1.45%, highest in the middle bands), while the forward rate rises with length from 0.29% to 0.38%. Longer posts do not earn more reactions; they are forwarded more. Media kind matters more than length: image and video posts both have a median reaction rate of 1.43-1.44%, GIFs 1.36%, and the 710 text-only posts 0.87%, with a lower median view count (7,769 against 10,315 for images) and the only clearly lower forward rate (0.20%).',
						source: '§8 · Figure 4'
					},
					{
						title: 'Markers travel in packs',
						text: "The mention and the hashtag appear together in 97.1% of the posts carrying either, because the house footer contains both, and the exclamation mark co-occurs with each of them at 46.6%. The quotation mark pairs weakly with everything (Jaccard at most 0.27) - which fits the audit's finding that it is a heterogeneous marker rather than one style. Any per-marker association is therefore measured against posts that also carry other markers, and the regression is what separates them.",
						source: '§8.2 What co-occurs'
					},
					{
						title: 'Affective topic, not stance',
						text: "With the induced lexicon all 24,986 German posts get a valence score (median -0.008; a tenth below -0.026, a tenth above 0.0002 - a compressed scale that is the lexicon's weakness, not a property of the text). By quartile (Q1 most negative, Q4 most positive) the reaction rates are 1.35%, 1.33%, 1.45% and 1.55% and the forward rates 0.29%, 0.32%, 0.38% and 0.33%; the most positive quartile is +0.15 reactions [0.11, 0.19] against the middle ones and the most negative -0.05 [-0.08, -0.02] reactions and -0.06 forwards [-0.07, -0.05]. The Spearman correlation is rho = 0.11 for reactions (p < 10^-60) and 0.07 for forwards (p = 10^-29) - small effects on a large sample, where the effect size rather than the p-value matters. War reporting is negative by construction, so the negative quartile is mostly the most violent events and the positive one the most institutional (agreements, aid, diplomacy); negation, irony and the domain shift of war vocabulary are unhandled, and this is a first measurement of affective topic, not of stance or the author's mood.",
						source: '§8.3 Sentiment · Table 2'
					}
				]
			},
			{
				title: 'The markers under audit',
				insights: [
					{
						title: 'Five precisions, one coder',
						text: 'The audit read 50 sampled positives per marker: attribution 47/50 correct (94%; misses are offiziell used as an adverb, not a source), quotation 21/49 (43%; misses are ship, drone and newspaper names and scare quotes), the old hedge list 27/50 (54%; mostly soll for plans and reports), the subscribe banner 40/40 (100% - but it was not in the CTA list), and the other call-to-action list 11/40 (28%; product ads and unterstützt/folgt as ordinary verbs). Each figure is a precision with a Wilson interval, read from a single coder, and no inter-coder coefficient exists. The banner is the telling case: perfect precision, yet absent from the list meant to catch calls to action.',
						source: '§9 The markers under audit'
					},
					{
						title: 'Three consequences for the marker names',
						text: "The hedge marker does not measure hedging: soll/sollte/sollen are 54% of its positives and mostly mark a planned or reported future ('15,500 adults are to be trained'), which is why it is now split into epistemic and modal lists that behave differently in the engagement analysis. The quotation marker is quoted speech only about half the time, so the engagement finding describes 'posts that use quotation marks', not 'posts that quote'. And the CTA list missed the house banner, which the audit says appears in 71% of the posts (77.6% in the §6 marker count) - the exact opposite of a rare event - while the 705 posts it does catch are mostly advertisements and ordinary verbs; a corrected measure would separate banner, ads and genuine calls.",
						source: '§9 · §6'
					},
					{
						title: 'What the audit cannot do',
						text: 'It cannot estimate recall for the word-list markers: a post that attributes without any of the listed words is invisible to it. It lowers confidence in two markers and raises it for one, but it is still a single-coder, positives-only check. A two-coder sample with a Krippendorff coefficient remains the next step.',
						source: '§9 · §4.4'
					}
				]
			},
			{
				title: 'Audience II: the discussion group',
				insights: [
					{
						title: 'A spike, not a slope',
						text: "MNChat is the channel's discussion group (and the project's chat bot, whose persona mode imitates group members from the same archive; this section uses the archive only in aggregate). Its 89,058 messages over three months come from 2,141 authors with a Gini of 0.933: the top 1% write 61.9%, the top 10% 93.1% and the bottom 90% 6.9%, far steeper than the 90/9/1 rule often quoted for online communities. The median author writes 2 messages and the most active one wrote 7,060. The largest class of that rule - the 90% who never write at all - cannot be seen in a message archive, so the true lurker share is necessarily higher than anything measured here.",
						source: '§10 Audience II: the MNChat conversation'
					},
					{
						title: 'Short messages, few replies',
						text: 'A group message is short: median 78 characters, a tenth above 296. 28.7% are replies, 10.7% end with a question mark and 21.3% contain an emoji. Conversation is the exception: the median parent message has one reply and the 90th percentile has two.',
						source: '§10'
					},
					{
						title: 'Growth and concentration moved together',
						text: 'Monthly volume rose from 17,366 messages in September to 31,735 in October and 28,966 in November (10,991 in the first half of December), while the share written by the 22 most active authors of each month rose from 58.7% to 72.0%. The group got bigger and its loudest voices got louder faster. That matters for anyone reading the group as a sample of opinion.',
						source: '§10'
					},
					{
						title: 'The group answers about an hour later',
						text: "Over the 96 overlapping days the channel posted 17.8 times a day on average and the group wrote 927.7 messages, with a daily correlation of r = 0.446 (95% bootstrap interval [0.28, 0.60]). Hourly, the cross-correlation peaks at a lag of one hour (r = 0.35) and decays symmetrically on both sides; a positive lag means the group is more active after the channel posts. The correlations are modest - a news channel explains part of the group's rhythm, not all of it - but their shape is consistent: publishing drives discussion with a short delay.",
						source: '§10 · Figure 5'
					},
					{
						title: 'The most-discussed messages are not in the archive',
						text: 'The ten most-replied messages of the window - between 21 and 60 replies each - are all absent from the archive, because it keeps what people write, not the channel posts forwarded into the group: the most-discussed objects are exactly the news posts it does not store. That identification is inferred from the reply structure; 61 of the missing parents can be matched to a main post of the channel within one minute of their first reply, and those 61 posts have a median of 3 comments (90th percentile 12, maximum 18). Per-post conversation therefore stays largely unobserved.',
						source: '§10'
					}
				]
			},
			{
				title: 'The filed camps',
				insights: [
					{
						title: 'Packaging differs more than punctuation',
						text: 'Over the 30 days to 16 December 2026 (posts of at least 80 characters, channels with at least 20 such posts: 655 channels, 296,327 posts; per-channel shares first, then medians), Table 3 compares channels by bias filing. UA-filed channels (22 channels, 14,004 posts) have the shortest posts (median 286 characters against 440 for un-filed), are the most emoji-dense (89.3% of posts contain an emoji, against 33.3% for RU-filed), the most flag-bearing (8.1%) and the most link-bearing (4.7% URLs, roughly double every other group - consistent with a feed assembled from official statements and agency copy). RU-filed channels (13 channels, 6,046 posts) are the emoji-poorest and nearly a single-language stream (Russian in 5,508 of 6,046 posts), while UA-filed posts split between Ukrainian (8,353) and English (4,506).',
						source: '§11 · Table 3'
					},
					{
						title: 'Punctuation is not a camp signature',
						text: "Exclamation marks run inversely to emoji - most frequent in the un-filed remainder (9.0%), least in UA-filed posts (4.1%), with RU-filed at 4.3% and other filed at 2.6%. Hashtags are rare everywhere (at most 0.9%). Quotation marks sit in a narrow band (21.2-29.0%) across all four groups: that is the shared citation typography of the region's languages, not a camp signature - and the audit makes it less surprising, since quotation marks are mostly names.",
						source: '§11 · Table 3'
					},
					{
						title: 'What a filing is, and is not',
						text: "Only 80 of the 885 catalogued sources carry a bias filing (UA 25 channels, RU 15, the rest spread over AZ, SY, IR, CN, IL, ZA, TR and a long tail); 805 carry none, including the paper's own channel. The filing is editorial curation, not a measured property: 55 of the filed sources are active feed sources, only 2 of the filed channels with an analysis row are official, and the code names the region a channel is filed under, not a leaning within it. Table 3's cohort is smaller than the filing counts (22 UA, 13 RU, 20 other, 600 un-filed), since it keeps only channels with at least 20 posts of 80+ characters in the window; 'un-filed' is the residual majority (266,979 posts), mixing languages and genres, not a fourth camp.",
						source: '§11 · Table 3'
					},
					{
						title: 'Three cautions, and one outlier',
						text: "The filed groups are small (13-22 channels in the cohort) and curated, so selection - which channels editors tile as feed sources - is entangled with any camp effect. Presence markers measure packaging, not stance: a flag emoji or a URL says how a post presents itself, not what it claims. The paper's own channel is un-filed and carries an emoji in 99.9% of its posts - above every camp median, and a different measure from the 93.6% emoji lead in §6 - an outlier of its own kind, for which the camps section is a 30-day cross-channel background rather than a verdict. What the table does establish is that the filing is not arbitrary: channels filed under UA and RU write measurably different kinds of posts.",
						source: '§11'
					}
				]
			},
			{
				title: 'What the numbers support, and what threatens them',
				insights: [
					{
						title: 'Five supported claims',
						text: "The paper lists five. First, the framing is flag-first and self-referential: almost every post opens with an emoji, most with a country flag, most name the channel or the group, and the topic tags are countries. Second, the style changed substantially over six years - fewer tags and pointers, far more exclamation marks, longer posts, more source words - with monotone trends that survive a permutation test. Third, the audience responds in a patterned way: quotation marks and the banner go with more reactions, the flag lead trades forwards for reactions, text-only posts get less of both, and the group's volume follows the posting rhythm within about an hour (r = 0.45 daily, interval [0.28, 0.60]). Fourth, the group is extremely concentrated (top 1%: 62% of messages), which matters for anyone reading it as a sample of opinion. Fifth, the filed camps differ in packaging, with UA-filed posts shortest and most emoji-heavy and RU-filed the emoji-poorest.",
						source: '§12 What the numbers support'
					},
					{
						title: 'Four things it does not support',
						text: 'It does not show why any of these associations exist - a post with a quotation may be more interesting, or simply be a different kind of event. It does not support a causal reading of any marker: the model holds some confounders constant, not all, and there is no experiment. It does not measure the reach of the group: 89,058 messages are a complete archive of the group but say nothing about how many people read them. And it cannot attribute comments to posts except in the 61 linked cases, so the per-post conversation stays largely unobserved.',
						source: '§12'
					},
					{
						title: 'Threats to validity, named',
						text: "Construct: the markers are lexical proxies (attribution 94% precision, quotation 43%, old hedge list 54%; recall unmeasured), and views, reactions and forwards are Telegram's own counters - visible engagement, not reading, with reactions existing for only part of the series. Internal: posts are not randomised, and the largest unobserved confounder is the event itself - a major escalation attracts both more sourcing and more forwards. External: one channel, one language, one country, one platform; the camps section is the only cross-channel measurement and covers 30 days. Statistical: with 25,000 posts small effects are significant, hence intervals, effect sizes, corrected families and a fixed seed, while thin groups (the 138 attack-lexicon posts) inherit small-sample bootstrap bias. Missing data: deleted posts are absent, the collector may have missed early posts, and all engagement is lifetime - each pushes in a knowable direction and is stated where it matters.",
						source: '§13 Threats to validity'
					},
					{
						title: 'Ethics, reproducibility and the honest sentence',
						text: "Only public channels and the public group are collected; no reader is tracked, no author identities are kept, and the work follows the Association of Internet Researchers' ethical guidelines and Boyd and Crawford's critical stance on big data. Every number comes from one script (analyze2.py) that reads CSVs pulled from the production databases and writes results2.json; the camps table comes from camps.sql, run read-only on 16 December 2026 (camps_fresh.txt). One seed (20261216) fixes every resampling step, under SciPy 1.18 and statsmodels 0.15 on Python 3.13, with the hand-coded audit sample saved alongside (audit_*.json) and the figures drawn in LaTeX from the same numbers. The next step is the one the corpus cannot take alone: a two-coder labelled sample of events and a semantic model of the text, calibrating the lexical heuristics against human frame, stance and marker-function codes with a published reliability coefficient. Until then the honest sentence is the paper's own: the corpus shows what was highlighted and what the visible audience did, not what any reader believed.",
						source: '§14 Ethics and reproducibility · §15 Conclusion'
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
						text: 'The paper separates six kinds - fabrication, distortion, misattribution, manipulation, recycling and satire - because they spread by different mechanisms and one label hides that. Two axes matter for spread: intent, which separates misinformation (false, no intent) from disinformation (false, deliberate) and malinformation (true but harmful), as Wardle and Derakhshan systematise it; and provenance, which separates items that carry their true origin from items whose origin is hidden. Only the provenance axis is directly observable from the outside - intent is always inferred.',
						source: '§2.1 · A taxonomy of "fake news"'
					},
					{
						title: 'Why Telegram is the observation point',
						text: 'Forwarding is a first-class action and the forward header carries the origin channel - a rare, honest piece of provenance in social media. Channels are broadcast feeds with one author, many readers and no recommendation feed, so the network of republication is the main distribution mechanism and therefore the main thing to measure. Public channels are readable without an account, which makes the corpus legally and ethically buildable, and the audience is multilingual: a single event appears in Russian, Ukrainian, English and German within hours, so a claim can cross a language border as well as a channel border.',
						source: '§2.2 · Why Telegram'
					},
					{
						title: 'Millions of texts, a modest channel panel',
						text: 'The 16 December 2026 snapshot of the record: 885 tracked channels in the registry (111 marked active; 80 filed by region - UA 25, RU 15, AZ 5, SY 5, IR 4, CN 3, IL 3, ZA 3, TR 2 and a long tail), 9,824,003 collected post texts from 2015-10-30 to 2026-12-15 (ru 3,871,839; uk 2,750,834; und 921,688; en 847,848; de 772,717; fa 186,675; az 113,501; tr 84,741), 11.1 million engagement readings (image 4.26 M, text 3.68 M, video 2.91 M, unknown 0.41 M, GIF 38 k), 873 crawled channel profiles and a citation graph of 205 weighted edges and 402 citations. Corroboration signals cover 88 channels and 15,332 posts (2,422 corroborated, 1,347 sourced), and 538 edits and 59 deletions were observed. It is a large textual record with a modest channel panel - the right shape for studying mechanisms, not for estimating global prevalence - and every table is a snapshot of a record that grows daily with the running backfill.',
						source: '§2.3 · The observable record'
					}
				]
			},
			{
				title: 'The copy network',
				insights: [
					{
						title: 'The loop is a model, not a law',
						text: 'The propagation loop runs from a source post through forwarders to copy channels and new audiences, with re-captioning, translation, media recycling and correction at its edges. The paper is explicit that it is a model: rumour spread has been modelled as contagion and as a race between diffusions, and empirical studies of homophilous communities find that they amplify what fits. The observable steps are the copies and the media reuse; the correction step at the end is the least observed one, which is why decay gets its own treatment later.',
						source: '§3 · Figure 1'
					},
					{
						title: 'Verbatim copies travel in hours, never across languages',
						text: 'Over the 30 days before 16 December 2026 the corpus holds 255,163 distinct texts longer than 80 characters; 28,732 appear in at least two channels and 2,085 in at least three (9,527 posts). For the latter the median time from first to last copy is 4.2 hours (249 minutes), a quarter finish within 38 minutes and the slowest tenth take more than 33 hours; the average text reaches 4.2 channels and the most-copied one 39. Not a single cluster mixes languages: identical text is copied verbatim, so a translation is a different text and a different cluster, and the copy network undercounts cross-language spread by construction.',
						source: '§3.1 · Verbatim copying'
					},
					{
						title: 'A sample panel, not a census',
						text: 'The Russian-language copy network is nearly three times as large as the Ukrainian one in this panel. The paper reads that as a property of the channel mix as much as of the ecosystem - the panel is a sample, not a census - so the difference should not be quoted as a fact about the two language communities. The same caveat governs every count in the section: they describe what the tracked channels saw in the window, not all of Telegram.',
						source: '§3.1 · the panel caveat'
					}
				]
			},
			{
				title: 'Citation between the camps',
				insights: [
					{
						title: 'The citation graph is almost entirely within-camp',
						text: 'The whole weighted citation graph on 16 December 2026, grouped by the first-token filing of both ends: other or un-filed pairs carry 85 edges (187 citations), UA citing UA 67 (97), RU citing RU 52 (117), UA citing RU exactly 1 (1 citation), RU citing UA 0. Within-camp citation is therefore substantial at 119 edges, while across camps there is one edge, from a UA-filed to an RU-filed channel, and none the other way. The row labels are the first-token filing, so "other / un-filed" covers every pair without a UA or RU end.',
						source: '§3.2 · citation table'
					},
					{
						title: 'A permutation test on only eleven channels',
						text: 'Of the 11 filed UA/RU channels that actually appear in the graph (6 UA, 5 RU), the camp labels are permuted across 10,000 permutations while the observed edge structure is kept. Exchangeable labels give 4.9 cross-camp edges on average, and the observed 1 or fewer occurs in 1.4% of permutations (p = 0.014). With 11 channels it is a small test, but the homophily it measures is large: the camps cite inside themselves far more than their shared activity would predict.',
						source: '§3.2 · permutation test'
					},
					{
						title: 'Hubs, and what the homophily means',
						text: 'The hubs are channels with an outsized quoting role: at the time of writing the most cited carry 38 weighted citations, then Caliber (18) and another (13), and the most citing are CensorNet (39), another (39) and Syrenka (38). This is a structural observation about the network, not about truth: claims are repeated inside a bubble and rarely relayed across the language or region border by explicit mention. Cross-border spread, where it happens, must go through other paths - forwarding without citation, translation or screenshots - which is exactly why media provenance matters.',
						source: '§3.2 · hubs'
					}
				]
			},
			{
				title: 'Media recycling and the hash archive',
				insights: [
					{
						title: 'Why media provenance needs embeddings',
						text: 'Recycled media is the classic vector of misattribution - an old explosion, a different city, a different year. Viz embeds every collected picture and video with CLIP and indexes the vectors in Qdrant, so a reused image can be found by similarity even after resizing, recompression or a new caption, a problem classic image forensics and perceptual hashing each solve from another side. Each hit carries its sightings - the earliest indexed post and the later reposts - which turns "this picture looks familiar" into an ordered list of dates and channels. In the engagement record, images dominate: 2.19 million image readings against 1.57 million text posts and 1.41 million videos.',
						source: '§3.3 · Media recycling'
					},
					{
						title: 'A hash is a hint, not custody',
						text: 'Of the 1,577 indexed items that carry a 64-bit difference hash, none shares its hash with another: at Hamming distance zero there is not a single multi-item cluster, so exact media never crosses a channel in this export. At distance 4 there are 7 clusters and none crosses a channel; at 8, 26 clusters of which 2 cross; at 10, 37 and 6; at 14, 56 and 16. In the same clusters the share of groups whose members all carry one caption rises with the threshold (1 of 26 at distance 8, 11 of 56 at 14), so loose thresholds group template relatives - the same stock graphic, the same meme layout - rather than copies. Reverse search remains the right tool for finding a reused picture, but at a loose threshold its output is a candidate list, not a chain of custody.',
						source: '§3.3 · the 1,577-item export'
					},
					{
						title: 'The full index shows the same asymmetry',
						text: 'On 16 December 2026 the index held 33,625 media items - 20,430 video frames and 13,195 photos - all with a 64-bit difference hash, but only 32,855 hashes are distinct: 232 hash groups cover 1,002 items, so an identical hash is the exception and a hash match is at best a hint. The sighting links carry the real evidence: 372 items are seen in more than one channel (351 in two, 11 in three, 6 in four, 4 in five), which is cross-channel travel the hash alone cannot establish. The perceptual hash is a good deduplicator and a poor provenance tool - the division of labour the architecture assumes: content hashes for identity, CLIP and sightings for provenance.',
						source: '§18.1 · What the hashes measured'
					}
				]
			},
			{
				title: 'Corrections, corroboration, advertising',
				insights: [
					{
						title: '538 edits, but 519 are one price ticker',
						text: 'The system observed 538 edits and 59 deletions, but the edit number needs reading first: 519 of the 538 belong to a single automated price ticker that rewrites the same message several times a minute. Only 19 edits across all other channels are genuine content changes, and a handful of those are live tickers as well. The interesting record is tiny but exact - the original text is preserved next to the replacement, so a claim can be followed from its first version to the correction, the one thing the correction literature says matters most. Deletions are the same story from the other side (among the recent ones a Disclose.tv post about an alleged Chinese spy, with preserved text, and two messages of the ticker), and both numbers are lower bounds: a deletion is only recorded if the collector sees it, and Telegram keeps no public tombstone.',
						source: '§3.4 · Corrections and deletions'
					},
					{
						title: 'Corroborated is not verified',
						text: "The signal job compares recent posts pairwise and counts, per channel, how many posts have a near-twin elsewhere (corroborated) and how many look like a repost of another channel's report (sourced). In the current window that is 86 channels with 11,914 posts, 1,858 corroborated and 739 sourced; the record table in §2.3, over a wider window, lists 88 channels, 15,332 posts, 2,422 and 1,347, so the counts should always be quoted with their window. These are descriptive counts, not verdicts - a corroborated post may be true and widely reported, or false and widely copied - and they are the raw material for distinguishing the two with a human in the loop.",
						source: '§3.5 · Corroboration and sourcing (counts from §2.3)'
					},
					{
						title: 'Advertising networks look like news networks',
						text: 'Not every copy network is news: among the most copied texts of the last 30 days are channel advertisements - lists of "best channels", a media network\'s self-promotion and a message claiming the reader was mentioned by an administrator and offering "VIP access". Several of these appear in 19 channels within roughly 7-12 hours. That is paid or coordinated amplification in its plainest form, and it is kept in the corpus precisely because it pollutes naive "virality" measures.',
						source: '§3.6 · Amplification advertising'
					}
				]
			},
			{
				title: 'The casebook',
				insights: [
					{
						title: 'Ten clusters, ranked by copies',
						text: 'The ten most copied texts of the 30 days before 13 December 2026, with channels, posts, span and combined reach: the hostile-list claim (ru) 37 channels, 50 posts, 22 days, 5.0 M; a channel recommendation 23, 32, 24 days, 1.3 M; SBU praise (uk) 18, 18, 2.8 h, 4.5 M; a decorated veteran and deputy (ru) 16, 16, 50 h, 5.2 M; a drone-warfare post 14, 14, 72 h, 2.2 M; the Ukrainian General Staff\'s message 14, 14, 5.9 h, 3.6 M; "ONLY THE TRUTH" 19, 19, 12 h, 1.2 M; "BEST CHANNELS 2026" 19, 19, 7.5 h, 1.2 M; "MEDIA NETWORK" 19, 19, 3.2 h, 1.2 M; "VIP access" 14, 19, 5.3 days, 1.6 M. The first channel is the earliest appearance in the corpus, and every row can be reconstructed from the database with the queries in §9. The descriptions are deliberately neutral: a cluster shows that a text was copied, not whether it is true.',
						source: '§4 · the casebook table'
					},
					{
						title: 'Early is not fast; reach is not audience',
						text: 'The most copied text took 22 days to reach its 37 channels, while a row with fewer channels finished in three hours: there is a fast, synchronised mode and a slow, persistent one, and "virality" is not one number. Reach is the summed subscriber count of the copying channels - subscribers overlap heavily, so it is an upper bound on unique people, useful for ranking clusters, not for estimating how many people read anything. The three promo rows (19 channels each within a working day, 1.2 M combined reach each) show that any ranking without an advertising filter is measuring advertising, and the "VIP access" scam ran more than five days, the slowest cluster despite being the least news-like.',
						source: '§4 · five readings'
					},
					{
						title: 'The difference is an attributable origin',
						text: "The SBU-operation cluster is the healthy shape of news distribution: the Ukrainian presidency's official channel published at 07:16 on 23 November 2026, and within 2.8 hours the same text had appeared in 18 channels with about 4.5 million combined subscribers - one authoritative source, many redistributors, no rewriting, and a short, clean provenance trail. The hostile-list claim first appeared at 03:00 on 20 November 2026 in one channel, kept accumulating copies for 22 days, reached 37 channels and about 5.0 million combined subscribers, has no obvious origin, is about intentions rather than events, and was never corrected in the observed record. The same measurement machinery describes both; the difference between them is not speed or size but the presence of an attributable origin.",
						source: '§4.1 · Two clusters, annotated'
					}
				]
			},
			{
				title: 'The life of a claim',
				insights: [
					{
						title: 'A field, not a line',
						text: "A claim's life is modelled as a field rather than a line, because the order matters: someone sows (the seed), the field grows (copies, forwards), someone harvests (attention, money, influence, subscribers), the matter mutates on the way, and pests feed on the same field. Only the middle of that cycle is observable from outside a channel network - the corpus sees the seed as the earliest copy, the spread as later copies, the mutations as distinct variants, and almost nothing of the harvest or of who finally eats the crop. The dashed return in the figure is the rare observed correction: a field is replanted, and rarely corrected.",
						source: '§5 · Figure 2'
					},
					{
						title: 'What proves each stage',
						text: 'Each stage is tied to an operational definition, a measured trace and a model: seed = earliest observed copy (A: six mirror channels within 102 s; B: official channel first, copied 36 s later); grow = later copies and forwards (1,907 texts in at least three channels, lifetime 47 minutes, 4.6 hours and 36.6 hours at p25, p50 and p90); matter = variants, edits, re-captioning (C: 19 of 20 posts are variants, A has 3, B has 5); harvest = traces of attention, money, subscribers (promos in 19 channels within 7-12 hours, a scam running 5.3 days, citation hubs); decay = correction or silence (538 edits of which 519 from one ticker, 59 deletions, A uncorrected for 22 days). The analogy is only worth something because each row is evidence instead of metaphor.',
						source: '§5.1 · What proves each stage'
					},
					{
						title: 'The heavy tail is a branching process',
						text: 'The measured lifetime distribution is heavy-tailed, which is what a branching process predicts: every copy can produce further copies, so the total offspring of one seed depends on the mean number of copies per copy. Below one the cluster dies within the hour, above one a few run for days, and the gap between 47 minutes at p25 and 36.6 hours at p90 is exactly that spread. The classical Daley-Kendall rumour model gives the mechanism: a spreader stops when it meets someone who already knows the story, so a rumour dies by saturation, not by being refuted.',
						source: '§5.1 · Why the lifetimes look like this'
					},
					{
						title: 'What each proof is worth',
						text: 'Seed is a lower bound - the earliest observed copy, and a channel not tracked then cannot be seen, the same limit source-detection methods live with. Grow is complete for the tracked panel and nothing more, since the panel is a sample; matter is countable but not semantically aligned (a variant is "a different text with the same opening", not measured drift of meaning); harvest has traces only - money as identical promo texts, influence as citation hubs - never intentions; decay is a lower bound too, because Telegram keeps no public tombstone. The resulting checklist says what this corpus can answer for any story: growth always, seeding usually (and the seed may be a mirror family rather than a person), mutation sometimes, harvest and correction almost never.',
						source: '§5.1 · §5.7'
					},
					{
						title: 'Three reports, exact and variant copies',
						text: 'The three traced clusters, matched by seed text so the counts are exact (variants counted separately), in the 30 days before 13 December 2026: A, the hostile-list claim (ru), 52 posts, 3 variants, 39 channels, 50 copies of the seed text in 37 channels; B, the SBU operation (uk), 23 posts, 5 variants, 23 channels, 18 exact copies in 18 channels; C, the veteran and deputy (ru), 20 posts, 5 variants, 20 channels, 1 exact copy in 1 channel. Variants are distinct texts sharing the same opening; exact counts copies of the seed text itself. These are the same reports followed in the casebook, now with variants separated from exact copies.',
						source: '§5.2 · The three reports'
					},
					{
						title: 'A mirror family does the sowing',
						text: 'The earliest copies of A came not from one channel but from six, all within 102 seconds: at 03:00:48, then the same brand\'s channels for Zaporizhzhia (+13 s), Mykolaiv (+25 s), Kyiv (+58 s), Odesa (+83 s) and Luhansk (+102 s). The "seed" is a family of mirror channels publishing in lockstep - a pattern no single-channel provenance analysis would see, and the clearest argument in the paper for storing every copy rather than the first. The claim then grew for 22 days (two to four copies on most days, a late spike of ten on 10 December) and produced three variants; the harvest is invisible because the text cites a list the corpus cannot see.',
						source: '§5.3 · A'
					},
					{
						title: 'Official channels sow, everyone grows',
						text: "B was first published by the Ukrainian presidency's official channel, then copied by the Zakarpattia administration channel (+36 s), the SBU channel itself (+43 s) and a television channel (+128 s); 23 copies appeared on that single day. Five variants exist (shorter excerpts of the same text) and 18 channels carry the exact seed. Here the harvest is an event and an official message: the seed is authoritative, the growth fast and attributable - the healthy shape of the cycle, and the contrast with A is attribution versus none, not truth versus falsehood.",
						source: '§5.4 · B'
					},
					{
						title: 'Rewriting can dominate copying',
						text: 'C was seeded by a large talk-show channel, followed ten minutes later by another political channel and then by rapid copies; 18 channels appeared on the first day and one on each of the next two. Yet only one channel carries the exact seed text: the other 19 posted variants - different excerpts, added commentary, a different framing. Copying is not the only mechanism; rewriting is, and a system that matched only exact text would score this cluster almost as zero.',
						source: '§5.5 · C'
					},
					{
						title: 'Motives leave traces, not intentions',
						text: 'The old MICE mnemonic - money, ideology, compromise, ego - and later regroupings that add revenge and recognition describe why someone runs a source, and in a channel network the motives are visible only as traces: money as promo texts and scams repeated across channels (rows 7-10, 19 channels per promo, a "VIP access" scam for 5 days), ideology as war claims and official wartime messaging (row 1, rows 3 and 6), compromise as account takeover (inferred, never observed directly), ego as commentary and self-promotion (row 2), recognition as reach and citations (the highest-reach rows at 3-4.5 M). Revenge is not separable here. The motives are not mutually exclusive - a promo can be paid and ideological - and a channel that copies a promo may be paid or simply a fan, so the harvest is where the data can support a hypothesis but never finish it.',
						source: '§5.6 · Why harvest: motives'
					}
				]
			},
			{
				title: 'Tools, verdicts, ethics',
				insights: [
					{
						title: 'Where the tools help, and where they cannot',
						text: 'Viz provenance search answers "where did this picture first appear": it is the strongest available defence against misattribution and its ordered sightings are citable, but similarity is not identity and the origin is only the earliest indexed occurrence. The RAG layer is the right tool for exploration and drafting and the wrong tool for verdicts - it retrieves what was written, not what is true - and the knowledge index holds only a pilot set of vectors at the time of writing, so that is a description of the mechanism, not of results. Language-model chats summarise the same corpus, and persona mode is the dual-use case: the same technique that helps an editor understand a source can produce convincing impersonation; the mitigation is provenance - keep the model grounded in retrieved posts and make the interface say what it is.',
						source: '§6 · Where the tools help'
					},
					{
						title: 'Falseness needs an outside source',
						text: 'The corpus has no ground-truth label, and the learned detectors the field offers generalise poorly across datasets and domains, so none is used here - the paper sticks to measurable structure. Three approaches are available: provenance (earliest occurrence, repost chain, edits - but the strongest evidence, "this video is from 2022, not today", comes from outside the corpus), agreement across independent channels (with the caveat that copy networks manufacture agreement) and model suggestions (throttled by API quotas and always human-reviewed). A credible claim of falsity therefore needs an external source - an official statement, the original footage, a fact-check - recorded with its link; the corpus\'s job is to say where and when the claim appeared and who repeated it.',
						source: '§7 · Measuring "fakeness"'
					},
					{
						title: 'The watchlist reading is the risk',
						text: 'Only public channels are collected; no reader is tracked and no author is identified beyond the public channel. The risk of compiling such a corpus is the risk of any watchlist - that a channel\'s presence in a dataset is read as a judgement - and the paper avoids it by reporting aggregates and never naming a channel as a source of falsehood without external evidence. The dual-use risks are real: persona models that imitate individuals, synthetic media that defeats similarity search, and "provenance laundering" - posting an item first in a friendly channel so the earliest indexed hit is the wrong one. The defences are the ones the stack implements: multiple accounts, long time spans, preserved edits and human review.',
						source: '§8 · Ethics, law and misuse'
					},
					{
						title: 'Queries short enough to repeat',
						text: 'The figures were produced with read-only SQL against the Newsmix production database, and the key queries are short enough to repeat: verbatim-copy statistics over 30 days (Listing 1), citation flows between filed region groups (Listing 2), and the casebook clusters with their first channel and combined reach (Listing 3). The casebook is the clearest promise: every row of it can be reconstructed from the database with the printed queries. That is the reproducibility bar the paper sets itself - a reader with database access can check the tables instead of trusting them.',
						source: '§9 · Reproducibility'
					},
					{
						title: 'What the conclusion claims - and what comes next',
						text: 'The conclusion replaces anecdotes with measurements: copy networks sized and timed, citation flows shown to be almost entirely within-camp, media provenance made searchable, corrections kept. It insists the numbers are small where they should be small (a couple of hundred citation edges) and large where the collection is strong (millions of texts, 56 languages), and that every one is a statement about a sample with a stated window. The honest next steps it names: enlarge the channel panel, finish the language and category metadata, and label a small verified set of known-false and known-true claims so the corroboration signals can be calibrated against something.',
						source: '§10 · Conclusion'
					}
				]
			},
			{
				title: 'The Viz system',
				insights: [
					{
						title: 'Provenance search for Telegram-native media',
						text: 'When a picture circulates as evidence of an event, the first question is whether it is the original post, a repost, or something older recycled. Manual reverse search is slow and often useless for Telegram-native media - compressed, cropped, watermarked with channel footers, or reposted as screenshots - so Viz treats provenance as nearest-neighbour search over an embedded media index built from the channels the collector already follows. It does not decide whether an image is true: it returns the earliest known occurrence and the list of later sightings with links, the same division of labour as a citation database - the tool supplies the record, the researcher supplies the judgement. The timing matters: in the weeks before the 2022 invasion the number of images posted by Russian milbloggers on Telegram rose by orders of magnitude.',
						source: '§11 · Introduction'
					},
					{
						title: 'Two modalities in one vector space',
						text: 'CLIP trains an image encoder and a text encoder so that a caption and its image land close together in a shared space; the open variants of that recipe were trained on billion-scale collections such as LAION-5B. Two consequences matter: an image can be searched with words and vice versa, and closeness is semantic rather than pixel-exact, which is what makes resized, recompressed or re-captioned near-duplicates discoverable at all. Qdrant stores the vectors with a payload - one collection per embedding space, cosine distance, payload filters for collection membership - while the metadata (channel, message, timestamps) stays in PostgreSQL, joined back by the vector id.',
						source: '§12 · Background'
					},
					{
						title: 'Three crates and three stores',
						text: 'Viz is a Rust backend and a SvelteKit frontend living in the same monorepo as Newsmix and the site (the standalone viz-sv repository has been merged into it). The backend splits into viz-core (domain types, the Qdrant index wrapper, collection filters, shared configuration), viz-api (the HTTP API for search, collections, history, thumbnails and health) and viz-ingest (the Telegram ingest: read channels, download media, embed and store); the frontend pages live under /viz and the admin health page under /admin/viz. Ingest writes three stores - metadata in PostgreSQL, files in the RustFS object store, vectors in Qdrant - and the API joins them back together for the UI.',
						source: '§13 · System architecture'
					},
					{
						title: 'Ingest keys on content, not on messages',
						text: 'The ingest process is a Telegram user client (grammers, the same MTProto library as the collector) with its own session; for each media message it downloads the file, computes a perceptual and a content hash for deduplication, embeds the media with the CLIP vision encoder, uploads file and thumbnail to the S3-compatible object store, inserts a media_items row (origin channel, message id, post date, media type, file key, hash, assigned collections) and upserts the Qdrant point with the embedding id and a payload carrying hash and collections. The same image forwarded through five channels should be one point with five origins, not five points: a message whose media is already indexed contributes an origin/backup link to the existing item instead of a new vector. Collections are labels on the payload (media, memes, newsmix), and the default collection also matches points written before collections existed, keeping old data searchable.',
						source: '§14.1-14.2 · Ingestion'
					},
					{
						title: 'Two hashes, two jobs, a linked origin',
						text: 'Two hashes are kept per item: the content hash over the file bytes finds exact duplicates and makes ingest idempotent (the same file forwarded twice becomes one row), while the perceptual difference hash finds near-duplicates that were resized or recompressed and lets a later analysis group a family of slightly different copies around one origin. Learned perceptual metrics such as the LPIPS family correlate better with human judgement than pixel hashes, but that cost is worth paying for ranking, not for deduplication - and deduplication matters because duplicated training and evaluation data distort what a model or a metric says it learned. The earliest post is not fixed at ingest time: a later backfill can find an older occurrence, so every sighting is stored as a link (channel, message, date) and the origin is derived as the minimum date - append-only and correctable.',
						source: '§14.2-14.3 · Hashes and origin'
					},
					{
						title: 'One search path, two query kinds',
						text: "The vector id (a UUID) is the only thing the index knows about a media item besides the payload - the difference hash as an i64 and the collection list - and everything human-readable is joined from PostgreSQL. A query, image or text, is embedded by the matching CLIP tower, sent to Qdrant as top-k with an optional payload filter (the default collection also accepts legacy points that have no collections key), and joined back for channel, message, dates and origin; the frontend then filters by post date, sorts by similarity, and serves thumbnails through the API's image proxy rather than a direct storage link, so the object store stays private. A search restricted to one collection is therefore a payload match in Qdrant, not a separate index.",
						source: '§15 · The vector index'
					},
					{
						title: 'What a person sees',
						text: 'An uploaded image goes through an optional crop step (the interesting region of a screenshot), is embedded with the vision encoder and searched like a text query; a drag anywhere on the page opens the drop overlay, with formats and size limit enforced before upload. The text input composes tags or a free description, and tags are persisted locally so a reload keeps the last query. The result grid shows thumbnail, channel and similarity score, and the details sheet adds the matched image, the origin channel with a link to the post, the backup channel, the match percentage and the history of sightings ordered by date - a bottom sheet on phones, a right-hand drawer on desktop, navigable with arrow controls, with each sighting linking to its Telegram message and to the channel page in Newsmix. Results show thumbnails rather than originals (a grid must load quickly on a phone while the original may be tens of megabytes); a missing thumbnail degrades to a placeholder rather than a broken image.',
						source: '§16 · The search experience'
					},
					{
						title: 'API, access and deployment',
						text: "The API surface is small and explicit: GET /api/collections (names and point counts), POST /api/search/text, POST /api/search/image, GET /api/history/:id (sighting history of one item) and GET /api/thumbs/* (the thumbnail proxy from the object store). Access follows the site's pass system - free users a daily budget, Pro and Max more, admins unlimited - enforced in the API layer, not the client. The API and ingest run as containers on the internal network, Qdrant and object storage on the app server, and the web application deploys with the site; configuration is environment-based (Qdrant URL and collection, object-store endpoint and bucket, Telegram API id and session path, CLIP model paths, upload size limit).",
						source: '§17 · Interfaces, administration and deployment'
					},
					{
						title: 'Similarity is not identity - the stated limits',
						text: "CLIP puts visually similar but different images close together, so a hit is a candidate, not proof, and very generic images (logos, maps, memes) return floods of neighbours; a systematic audit of Google's reverse image search found most top-ranked results irrelevant or repeating the misinformation, with debunking content under 30%. Retrievability varies by image type - abstract images such as charts and diagrams are much harder to find again than natural photographs across engines - and the same holds for this embedding approach. Origin means earliest indexed, a lower bound over the corpus: if a channel was not tracked when a picture first appeared, the system reports a later origin. OCR and text-in-image are not extracted, text queries only work for concepts the encoder understands, and collection embedding spaces are fixed, so points from a model of another dimension cannot share a collection.",
						source: '§18.1 · Limitations'
					},
					{
						title: 'Privacy, and the honest conclusion',
						text: "Only public channel media is indexed; provenance records are themselves a privacy surface because they can reveal where a person was, and the emerging answer is selective disclosure - cryptographic proofs over provenance assertions instead of revealing everything. The system stores no user identities and the API exposes channel-level metadata only; the one privacy-sensitive element is the ingest account's Telegram session, which lives on the deployment host and never in the repository. The paper's norm is to report with links to the original, not to accuse a channel that reposts without credit. Its conclusion is modest: Viz turns reverse media search into a repeatable measurement - embed once, search many times, keep the provenance - whose value is the completeness of the sighting list (one channel in March, thirty in June), with better deduplication, OCR for screenshots and an evaluation set of known provenance pairs as the next steps.",
						source: '§18.2 · §19'
					}
				]
			},
			{
				title: 'Auditing the factuality score',
				insights: [
					{
						title: 'The inventory: what exists',
						text: 'Newsmix carries two reliability instruments: editorial per-source rating and reliability fields with note and timestamp, and an automated per-channel factuality score on a 1-5 scale, computed by a language model from a sample of 25 posts alongside a category and an official-channel flag. The inventory is the first finding: the editorial columns are empty for every one of the 885 sources (rating 0, reliability 0, note and timestamp 0), so any claim that "editors rate this channel 4/5" is false by construction. The automated analysis table covers 786 channels but only 59 carry a score (7.5% of analysed channels, 6.7% of the catalogue), each judged on exactly 25 posts by one of three free-tier models (20, 20 and 19 channels); scores occupy 2-5 only - twenty-five 2s, fourteen 3s, fifteen 4s and five 5s - and the bottom of the scale is unused. The corroboration signals exist for 86 channels of which just 7 overlap the scored set, only 4 of the 59 scored channels carry a bias filing (2 UA, 1 RU, 1 other), and so the validation sample for the one behavioural ground truth is seven channels - a fact that bounds every conclusion.',
						source: '§20.1 · The instrument inventory'
					},
					{
						title: 'It does not predict audience behaviour',
						text: 'Over the 59 scored channels, Table 1 gives Spearman correlations of the score with nine behavioural measures: view ratio 0.14 (p = 0.28), reactions per view -0.05 (p = 0.72), forwards per view 0.07 (p = 0.62), edits 0.18 (p = 0.19), deletions 0.11 (p = 0.42) and subscriber count (log) -0.01 (p = 0.94); in the seven-channel overlap with corroboration signals the corroborated share is -0.23 (p = 0.62) and the sourced share -0.66 (p = 0.11), reported only to show that the most relevant validation cannot currently be run. Forward share is -0.32 (p = 0.014) and posts per day 0.22 (p = 0.095); only total posts in the corpus (0.41, p = 0.001) survives a Bonferroni correction for nine comparisons (alpha about 0.006), and that association is shared by any score rewarding institutional regularity. Median subscriber counts are non-monotonic in the grade - 141,625 at 2, 304,188 at 3, 79,211 at 4, 53,419 at 5 - and a detector of reliability should not peak its audience at the middle grade.',
						source: '§20.2 · Table 1'
					},
					{
						title: 'What it does predict: genre',
						text: 'Official status rises steeply with the grade: 2 of 25 channels scored 2 are official (8%), 2 of 14 scored 3 (14%), 5 of 15 scored 4 (33%) and all 5 scored 5 (100%); collapsed at the 4-or-above boundary, official channels make up 50% of the high group against 10% of the low group (Fisher exact p = 0.002). The threshold-free summary is an AUC of 0.803 (bootstrap 95% interval [0.643, 0.932]) - a real signal of institutional form, with an interval that wide because there are only 59 scored channels. Category tells the same story: every milblog (6) and meme channel (3) scored 2, every aggregator 3 or below, 12 of 15 media channels 4 or 5, and all five 5s are media outlets; model identity leaks too (particle-1 has 12 of 20 channels at 2, nemotron-3-ultra has 11 of 19 at 4 or 5).',
						source: '§20.3 · Table 2 · Figure 6'
					},
					{
						title: 'Why a genre label is not enough',
						text: 'A working score would be valuable: false and distorted news spreads measurably differently from verified news, so a calibrated instrument could weight feeds, flag aggregators and prioritise human review. But a score that merely restates a channel\'s genre in numeric form would be worse than useless if treated as evidence, because it would launder a stereotype into a measurement. Genre - officialdom, media professionalism, aggregator practice - is genuinely correlated with reliability in the world, and a cheap classifier of genre has uses; what invites a stronger reading than it has earned is the stored instrument: a 1-5 "factuality" number, sampled from 25 posts by one of three rotating free models, never validated against corroboration (the overlap is seven channels), and confounded with the category and official flags computed in the same pass. Used as a prior for human review it is defensible; used as evidence about a channel\'s truthfulness it is not.',
						source: '§20 · the question · §20.3'
					},
					{
						title: 'What would make it a measurement',
						text: "Three repairs would convert the score from genre label to instrument: populate the overlap - run corroboration signals for all scored channels (and rescore signal-covered ones) so validation samples reach hundreds rather than seven; measure the measurers - rescore a fixed subset with each model and with a human rater, and publish inter-rater agreement, since the per-model distributions already suggest effects a single stored grade hides; and fill the editorial columns for a calibration subset, because even 100 human ratings would anchor the automated scale in a way no behavioural proxy can. Until then the honest label for the stored number is estimated institutional factuality, with the emphasis on estimated. The paper's own summary is the same split: yes to official status, category, model identity and archive size; no to corroboration, sourcing, correction and realised reach.",
						source: '§20.4 · What would make it a measurement'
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
						text: 'Across the 637 active channels the median post reaches 9.6% of the subscriber count within 24 hours, with an interquartile range of 5.0-16.4% and a 90th percentile of 25.4%: the typical Telegram news post is counted by roughly one in ten subscribers on its first day, and even a top-decile channel reaches only one in four. A subscriber count is a stock, not an audience - subscribers accumulate over years, rarely unsubscribe in large numbers and include the dead, the duplicated and the indifferent. The view count is the only part of the pair that is measured per post, on the day the post went out.',
						source: '§1 Introduction · §3 How much of the audience shows up?'
					},
					{
						title: 'The cohort behind the headline',
						text: 'The headline is measured on a deliberately narrow cohort: sources that posted at least 20 times in the 30 days to 13 December 2026 (748 sources qualify on engagement data alone), have a profile with a subscriber count of at least 1,000, and a non-zero median 24-hour view count - leaving 637 active channels. For each of them the view ratio is the median views within 24 hours divided by the subscriber count, with a lifetime variant (median total views over subscribers), median reactions per view and median forwards per view as sensitivity measures. Every restriction shrinks the denominator, which is why the paper states the funnel before the number.',
						source: '§2.1 Channel audiences'
					},
					{
						title: 'Size buys reach, not attention',
						text: 'Median 24-hour views scale almost proportionally with subscribers (log-log slope 1.02, 95% bootstrap interval [0.97, 1.06], Pearson r = 0.86): bigger channels do reach more people. But the ratio varies by more than an order of magnitude between the 5th and 95th percentiles, and the median view ratio hardly moves across subscriber buckets - 9.8% for the 82 channels of 1k-10k subscribers (median 5,404 subscribers, median 492 views), 8.0% for the 221 at 10k-50k, 9.3% for the 201 at 50k-200k, 13.2% for the 103 at 200k-1M and 11.6% for the 30 over 1M (median 1,555,895 subscribers, 253,476 views). The subscriber count predicts the audience only loosely.',
						source: '§3 · Table 1'
					},
					{
						title: 'The window changes the number, not the picture',
						text: 'Using lifetime views instead of 24-hour views raises the median ratio to 13.1% and lowers the share of channels under 5% from 24.3% to 16.2%. The choice of window matters for every rate in the paper, but the qualitative picture does not change: most subscribers do not see most posts, even when the count has had years to accumulate. Both readings are computed on the same 637-channel cohort, so the difference is the window, not the sample.',
						source: '§3'
					},
					{
						title: 'The filing separates reach most',
						text: 'The bias field is set for only 80 of 885 sources - a free-text region code, UA for 25 channels and RU for 15, the rest spread thin - and on the same 637-channel cohort UA-filed channels reach a median 17.5% of subscribers per post against 6.3% for RU-filed, 7.8% for other-filed and 9.6% for the 590 un-filed ones. A Mann-Whitney test gives p = 0.015 for UA against RU and p = 0.017 for UA against un-filed, both surviving a Benjamini-Hochberg correction across the four comparisons (adjusted q = 0.034), while RU against un-filed (p = 0.27) and other-filed against un-filed (p = 0.36) show nothing. The filed groups are small and curated - 55 of the 80 filed sources are active feed sources, and UA-filed feed channels are assembled around official statements - so this is as much a selection effect as a camp effect, but the UA-filed minority is plainly not a random slice of the corpus.',
						source: '§3 · Table 2'
					}
				]
			},
			{
				title: 'Zombie audiences',
				insights: [
					{
						title: 'A quarter of channels reach under 5%',
						text: 'The threshold table turns the distribution into counts: 10 channels (1.6%) reach under 1% of subscribers per post, 39 (6.1%) under 2%, 155 (24.3%) under 5%, 326 (51.2%) under 10% and 527 (82.7%) under 20%. The severe group is small, but the broader gap group is large: 120 of the 155 channels under 5% have more than 20,000 subscribers. A zombie-audience candidate is an active channel that claims a substantial subscriber base yet reaches only a small fraction of it per post - at these counts that is a quarter of the active corpus, not an edge case.',
						source: '§4 Zombie audiences · Table 3'
					},
					{
						title: 'Posting volume does not explain the gap',
						text: 'Posting more does not explain the gap: the Spearman correlation of the view ratio with posts per day is -0.03 (p = 0.47). Channels posting over 100 times a day are rare - 9 of 637 - with a median ratio of 4.7%. The correlation uses all 637 channels; the 9-channel median is only an illustration.',
						source: '§4'
					},
					{
						title: 'Not a small-channel artefact',
						text: 'The gap is not a small-channel artefact: the share of channels reaching under 5% is 27% among those with 10k-50k subscribers and still 17% among million-subscriber channels. Figure 2 shows the median ratio hovering in the single digits to low teens at every bucket - the gap persists at every scale, so size buys reach, not attention. The largest channels are not exempt: the share under 5% is still 17% among million-subscriber channels.',
						source: '§4 · Figure 2'
					},
					{
						title: 'What the largest candidates can and cannot say',
						text: 'Several of the biggest gap candidates are very large official or broadcast outlets: subscriber counts in the millions, median 24-hour views in the tens of thousands. That has innocent explanations - an official channel works as an archive and alert service that few subscribers open daily, and its subscribers may have joined for a crisis and stayed out of inertia - and less innocent ones, from historic subscriber inflation to audiences assembled for momentum. The view ratio alone cannot separate these stories and the paper does not try: what it establishes is the size of the phenomenon, and that a subscriber count should not be quoted as an audience without the realised-reach correction.',
						source: '§4'
					}
				]
			},
			{
				title: 'The participation funnel',
				insights: [
					{
						title: 'Reactions and forwards narrow it twice more',
						text: 'At the median active channel, reactions amount to 1.67% of 24-hour views (interquartile range 0.62-3.14%) and forwards to 0.34% (0.17-0.63%), both ratios of 24-hour medians. Per 1,000 views the typical post earns about 17 reactions and 3 forwards. The two are different behaviours - approval versus spread - and both are two orders of magnitude thinner than the view count they divide.',
						source: '§5 The participation funnel'
					},
					{
						title: '10,000 subscribers: 960 view, 16 react, 3 forward',
						text: 'Combined with the view ratio, the full funnel at a typical channel looks like this: of every 10,000 subscribers, about 960 view a post within a day, about 16 react to it and about 3 forward it. Reading is not the end of the funnel, and each later step is thinner by another order of magnitude. All three numbers are 24-hour medians, which is why they combine into a single funnel.',
						source: '§5'
					},
					{
						title: 'Three nested minorities',
						text: 'Public metrics therefore describe three nested minorities: readers within subscribers, reactors within readers, and forwarders within reactors. Any statement about "what the audience thinks" based on reactions is based on the second-smallest of these groups. The number usually called engagement is the smallest meaningful trace of an audience, not the audience itself.',
						source: '§5'
					}
				]
			},
			{
				title: 'MNChat and the 90/9/1 rule',
				insights: [
					{
						title: 'The archive measured',
						text: 'MNChat is the discussion group attached to the flagship news channel, and its archive in this study covers 9 September to 13 December 2026 - 96 days - with 89,058 messages from 2,141 distinct authors, 25,588 of them replies. Only authors who posted at least once are visible: pure readers leave no trace in a message archive, a limitation that returns when the 90/9/1 rule is discussed. Participation is summarised with the message shares of the top 1%, next 9% and bottom 90% of authors, the Gini coefficient of message counts and the share of single-message authors.',
						source: '§2.2 Group participation'
					},
					{
						title: 'The shares are steeper than 90/9/1',
						text: "Among the 2,141 authors who posted at least once, the top 1% (22 people) wrote 62.8% of all messages, the next 9% (193 authors) 30.4% and the bottom 90% (1,926 authors) 6.9% - far steeper than the folk rule of 90% lurking, 9% occasional and 1% producing almost everything. The top 10 authors alone produced 44.3% of the group's messages, and the single most prolific author wrote 7,060 messages, 7.9% of the archive. By construction the groups are 1%, 9% and 90% of authors; their shares of the conversation are anything but.",
						source: '§6 MNChat and the 90/9/1 rule · Figure 3'
					},
					{
						title: 'A spike, not a slope: the long tail',
						text: 'The distribution below the top is just as extreme: the median author wrote 2 messages, 49.0% wrote exactly once and 75.3% wrote five or fewer, with a Gini coefficient of 0.933, near the maximum for a distribution of this size. Only 664 authors (31.0%) ever replied to anyone, although replies make up 28.7% of all messages. Replying, like posting, is concentrated in the core.',
						source: '§6'
					},
					{
						title: 'The rule cannot be tested in full',
						text: "The 90/9/1 rule can only be tested on its contribution side here: lurkers post nothing and are invisible in a message archive, so the true lurker share of MNChat's membership is necessarily higher than anything computed. What the archive shows is the shape of the contributing side, and it is a spike, not a slope - a group in which 1% of speakers produce almost two-thirds of speech is not a group whose visible conversation represents its membership. The invisibility of the silent majority is the theme of the collection sections in miniature: the most important denominator is often the one the platform does not record at all.",
						source: '§6'
					}
				]
			},
			{
				title: 'The catalogue is a claim too',
				insights: [
					{
						title: 'The flags describe intent, not coverage',
						text: 'The catalogue holds 885 sources, assigned to collector accounts 23847013 (478 sources) and 24020245 (407). Two flags describe current intent: is_active (111 sources, the feed sources joined with priority) and collect (318 sources, collected for statistics only); their union, the sources the collector currently wants joined, is 394, and the remaining 491 are catalogue entries that are neither - mostly historical sources whose posts remain in the corpus but which no account currently prioritises. The flags overlap, so their union (394) is smaller than the two counts together.',
						source: '§7 The catalogue is also a claimed number'
					},
					{
						title: 'Four true counts, one factor of two',
						text: 'Observed coverage is far wider than intent: 856 of 885 sources (96.7%) have at least one post in the corpus; 748 appear in the 30-day engagement window; 746 posted within 30 days of 13 December, 719 within 7 days and 573 within the last day. "885 tracked channels" counts the catalogue, "394 wanted" current collection intent, "856 with posts" historical observation, "746 active" the living - all four are true, and a paper that swaps one for another errs by up to a factor of two. The audience analysis sits inside this funnel: its 637 channels are the 746 recently active sources further restricted to at least 20 posts in 30 days, at least 1,000 subscribers and a non-zero median view count.',
						source: '§7 · Figure 4'
					},
					{
						title: 'The dark tail of the catalogue',
						text: 'At the other end, 29 catalogued sources have never yielded a post and 93 further sources have been silent for over 90 days: 122 sources (13.8%) are catalogue entries without a current voice. The wanted flags cut across that dormancy in a way that shows the collector working as intended: of the 29 never-posted sources, 8 are currently wanted (being joined or awaited), while of the 93 silent ones only 12 are wanted. The catalogue remembers channels the collector has given up on - correct for a historical corpus, and one more reason not to read 885 as current coverage.',
						source: '§7 · §8.2'
					},
					{
						title: 'The operational fifth view',
						text: "The collector status table adds a fifth, operational view. Account A is joined to 481 channels and account B to 393 (plus 12 and 24 supergroups and 3 groups each); only 8 wanted sources were missing from their account's joined set at snapshot time (2 and 6), and 34 and 77 sources are marked active feed sources. The joined sets are larger than the assigned sources because they include non-source chats, and joining is deliberately throttled (a bounded number of joins per run, within the platform's channel-slot limit), so the missing tail is worked through slowly rather than at once.",
						source: '§7 · Table 4'
					}
				]
			},
			{
				title: 'The structural blind spots',
				insights: [
					{
						title: 'Some channels can never be seen',
						text: "A collector account can only join what it can name. 819 sources carry a public username, only 6 carry an invite in the source table, and profiles hold an invite link for just 43 of 873 profiled sources (fetched for 70). Private or unlisted outlets are invisible by construction, however newsworthy - a selection decision made by the platform's privacy model, not by the researcher - and it correlates with editorial stance, since outlets that avoid public listing are not a random sample of outlets.",
						source: '§8.1 Unjoinable channels'
					},
					{
						title: 'Incompleteness is silent',
						text: 'Backfill status exists for 854 sources: complete for 627 (73.4%) and incomplete for 227 on 13 December - and the incomplete channels held 3,641,274 of the 6,424,410 recorded backfill posts, 56.7% of the archive volume. The backfill error column is empty even for incomplete rows: incompleteness is silent, discoverable only from the done flag. Any longitudinal claim ("channel X has posted since 2016") must therefore be conditioned on backfill completion, not on the oldest stored post.',
						source: '§8.2 Incomplete archives'
					},
					{
						title: 'A day later: steadier, same shape',
						text: 'By 01:42 UTC on 14 December, 641 of 854 backfills were complete and 213 remained; the incomplete channels held 3,857,860 of 7,016,680 recorded backfill posts (55.0%), with a median of 14,464 recorded posts per incomplete channel against 1,787 per completed one (on 13 December the medians were 12,931 against 1,683). The oldest reached post of an incomplete backfill was younger - median oldest year 2025 against 2024 for completed ones - and 74% of incomplete backfills had not yet reached before 2024. Incompleteness concentrates where archives are deep, so the channels most worth studying longitudinally are the least completely archived: a selection effect inside every time-series claim.',
						source: '§8.2'
					},
					{
						title: 'A short observed span',
						text: 'The median observed span per channel - first to last stored post - is 1.75 years, with a 90th percentile of 4.8 years. Even complete-looking channels rarely offer the decade of history their subscriber counts imply, which is one more reason a subscriber count and an archive measure different things. Any longitudinal reading of a single channel is bounded by that span.',
						source: '§8.2'
					},
					{
						title: 'Metadata is thinner than the posts',
						text: 'Source-level metadata is thinner than post-level data: the language field is set for 1 of 885 sources, the category field for 0, and bias filing exists for 79. Profiles are better - 873 of 885 sources profiled, 804 with a username - but still leave gaps, and per-post language classification has to substitute for channel language throughout the series. Analyses that group channels by language or topic are thus grouping by inferred properties of their posts, with the uncertainty that implies.',
						source: '§8.3 Metadata gaps'
					},
					{
						title: 'Media coverage is the thinnest layer',
						text: 'The media archive is the thinnest layer: its 1,595 sightings in the audit window come from just two channels (the meme collection), against 885 catalogued sources, so image-level provenance covers a sliver of the corpus and every image-reuse claim inherits that denominator. By the morning of 14 December the same two-channel watchlist held about 3,600 sightings under a full-history backfill of the meme channel, and a separate news-channel collection was scheduled to start later that day. Until it does, text coverage (856 channels with posts) and image-hash coverage (2 channels) differ by orders of magnitude and must never be quoted interchangeably.',
						source: '§8.4 Media coverage'
					}
				]
			},
			{
				title: 'Reliability and the limits of the numbers',
				insights: [
					{
						title: 'What two accounts collect per day',
						text: 'In the 13 days to 13 December the daily counters record a median of about 503 posts per account per day (medians 504 and 502; totals 6,494 and 6,201 posts). The minima - 67 and 71 posts - fall on the first, partial day, and on one and two further days respectively an account collected under half its median volume. The first day is not comparable with the rest precisely because it was partial.',
						source: '§9 Operational reliability'
					},
					{
						title: 'Every crawl run lists failures',
						text: 'All 31 crawl run records in the window list failures: 382 failed sources against 8,210 successes, 4.4% of attempts, with 7 full runs (at least 800 sources done) and 18 short ones (under 50 done, including aborted or partial runs). No run is clean, but the failure mass is small and steady rather than catastrophic - the signature of a handful of permanently problematic sources (unjoinable, renamed or rate-limited) failing in every run, not of instability. That is the optimistic reading: the run table stores no per-run error text, so the audit cannot distinguish those sources from transient failures.',
						source: '§9'
					},
					{
						title: 'Three bounds on every audience number',
						text: 'The audience results are bounded three ways. The view ratio is a stock-flow mismatch by design: subscribers accumulated over years are compared with one day of attention, so channels whose subscribers joined for a single crisis will look dead even if their remaining audience is real. Telegram view counts are platform counters, not unique readers - they can be inflated by forwards and previews and never decrease - so the 24-hour window is the cleanest available proxy but still a proxy. And the channel sample is only what Newsmix can observe: invite-only and unlisted channels are absent, and their audiences may behave differently.',
						source: '§10 What the claimed numbers cannot show'
					},
					{
						title: 'Five rules, and the sentence behind them',
						text: 'Five reporting rules follow: quote realised reach with subscriber counts (median 9.6%, a quarter under 5%); name the population - catalogue 885, wanted 394, observed ever 856, active in window 746 - since the choice changes every rate by up to a factor of two; condition archives on backfill (26.6% incomplete on 13 December, 213 of 854 by the morning of 14 December); treat metadata as inference; and state media coverage separately (856 channels of text against 2 of image hashes). Each rule names a denominator that a claim could silently assume. The sentence behind them is the same for both halves of the paper: 885 is a claim, 394 to 746 is the observation, and the gap between them is where every corpus result quietly lives - just as a channel with a million subscribers and a 3% view ratio has about 30,000 people seeing a typical post, and the other 970,000 are a claim, not an audience.',
						source: '§10 · §11 Conclusion'
					}
				]
			},
			{
				title: 'The collection system',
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
						text: 'The update listener receives every new message of the joined sources and forwards each post into a private backup channel, which is both archive and hand-off point. The processor reads its own forwarded posts back from there, resolves the destination and publishes the formatted post. Because the backup channel is an ordinary Telegram chat, the hand-off survives restarts - a processor outage loses nothing, the posts wait.',
						source: '§15.2 Live listening and the backup channel'
					},
					{
						title: 'The backfill is resumable by design',
						text: 'For every joined source the collector reads old history in pages of a hundred messages, 500 posts per visit, round robin across channels with a pause between them. Progress is persisted per channel in mn_source_backfill (channel id, oldest message id and date, posts, done flag, error, updated_at): the oldest message id seen is the resume point, so a restart continues where the last visit stopped instead of rereading everything. The horizon is configurable - BACKFILL_DAYS limits how far back to read (zero means to the first post), BACKFILL_SINCE sets an absolute date, BACKFILL_OFF disables the task - and because every media kind is stored, the backfill is what turns a newly tracked channel into a usable time series.',
						source: '§15.3 History backfill · Listing 1'
					},
					{
						title: 'One backfill visit, step by step',
						text: "One visit is the unit of the backfill: start at the channel's oldest_id (0 = newest post), fetch a page (limit 500) newest first, stop at the horizon, skip all but the first message of an album, upsert the readings by channel and message id, insert new captions into mn_post_text, then save progress with done set when the page was short or the horizon was reached. Three details follow: a photo album counts once, the progress row is written after the batch is stored so a crash re-reads at most one batch, and done is not permanent. A channel that later gains history (after a Telegram merge, say) can be reset by truncating its row.",
						source: '§15.4 Anatomy of one backfill visit · Listing 2'
					},
					{
						title: 'Three slower tasks run beside the listener',
						text: "A daily crawl re-reads recent posts to refresh view, reaction and forward counts; a 24-hour reading stores each post's engagement at roughly one day of age, separating the first burst of attention from the long tail; and a profile crawl fetches per channel the subscriber count, creation date, invite link, title and description into mn_source_profiles. These are the tasks behind every rate in this paper - and the reason the 24-hour variants exist only for recent posts. Two of them write the tables the audit later reads: readings into mn_post_engagement, profiles into mn_source_profiles.",
						source: '§15.5 Daily crawl, 24-hour readings and profiles'
					}
				]
			},
			{
				title: 'The data model, metrics and interfaces',
				insights: [
					{
						title: 'Durable record versus measured number',
						text: 'The schema separates the text from the engagement: mn_post_text is the durable record, mn_post_engagement is a measurement that gets updated. The analysis tables (mn_channel_analysis, source_signals) are derived and recomputable, while the source row is editorial and never overwritten by a job. The source row is the only table an editor writes; everything else is collected or derived.',
						source: '§16 The data model'
					},
					{
						title: 'What each table holds',
						text: "The table map is short. sources holds one row per tracked channel (name, username, region code, language, category, official flag, destination, account, active flags); posts is the processor's delivery ledger; mn_post_text the text or caption of every collected post with language and analysis columns; mn_post_engagement the views, reactions, forwards, 24-hour reading and media kind. Around them: mn_source_links aggregates every t.me mention or forward between channels as weighted edges; mn_source_profiles the crawled metadata; mn_channel_analysis the language model's per-channel profile; mn_source_backfill the history progress; and source_signals corroboration and sourcing counts over a 14-day window.",
						source: '§16'
					},
					{
						title: 'The engagement rate is a formula',
						text: "For a channel with S subscribers and posts with vi views, the engagement rate is ERR = mean over posts of (vi / S) · 100, computed over windows of recent posts, with ERR24 using the views measured after one day. Ranking uses only channels with at least a thousand subscribers and a few posts, so a single viral post cannot define a channel's score - the same guard that keeps the audience analysis honest. The 24-hour variant is the one the audience analysis above builds on.",
						source: '§17.1 Engagement rate'
					},
					{
						title: 'Reach, forward share and near-twins',
						text: "Reach combines the subscriber counts of profiled sources with the share of posts that are forwards: a high forward share means a channel redistributes rather than reports, a low one that its own reporting dominates. Corroboration compares recent texts pairwise - two posts corroborate when they appear within a time window and share enough distinctive words (Jaccard similarity above a threshold and a minimum number of shared words) - and a channel's sourced count is how many of its posts look like a repost of someone else's report. The windows are deliberately short: the question is whether the same claim appeared in several channels at the same time, not whether two channels ever wrote about the same topic.",
						source: '§17.2 · §17.3'
					},
					{
						title: 'Every t.me link is an edge',
						text: 'Every t.me/<username> link in a post is resolved against sources.username, giving a directed weighted graph: an edge from the citing channel to the cited one, weighted by how many mentions it made. It is materialised as a view (citation_edges_v2) and powers the network explorer, the per-channel "cited by / cites" lists and the community colouring. In the 16 December audit the graph held 205 weighted edges (402 citations), leaving most active channels isolated.',
						source: '§17.4 The citation graph · §19'
					},
					{
						title: 'Three interfaces over one data source',
						text: 'The web app serves the channel list and detail pages (profile, scores, engagement chart, media history, citation map, word cloud, post history), the statistics page, the network explorer with communities, comparison and favourites - the Intel pages reuse the same overview figures for country briefs, and the live feed turns them into a minute-by-minute dashboard. The HTTP data API exposes roughly one endpoint group per domain (/newsmix/sources, /overview, /engagement, /network, /words, /history, /post-events, /talking-points and the administrable source endpoints), and the MCP server wraps the same API as tools for bots and agents (fwd_links, newsmix_search, knowledge_search for the RAG) with per-caller limits. All three read the same tables, and none of them touches PostgreSQL except through the data API.',
						source: '§18 Interfaces'
					}
				]
			},
			{
				title: 'The audit, the datasheet and the ethics',
				insights: [
					{
						title: 'The audit snapshot: channels and texts',
						text: 'The read-only audit of the production database on 16 December 2026 found 885 tracked channels of which only 111 were marked active (34 on collector account 23847013, 77 on 24020245) plus 318 collected for statistics only - many inactive ones still had recent posts, because collection and the editorial active flag are separate concepts. It also holds 9,846,079 stored post texts (9,072,027 distinct - 7.9% of the rows repeat an earlier text, mostly verbatim copies between channels) from 30 October 2015 to 15 December 2026, 11.1 million engagement readings (image 4.26 M, text 3.68 M, video 2.91 M, unknown 0.41 M, GIF 38 k), and 873 channels with a crawled profile (average subscriber count 174,833). The snapshot is a moment, not the corpus: its counts move as collection continues.',
						source: '§19 Reliability and data quality'
					},
					{
						title: 'The audit snapshot: backfill and readings',
						text: "At the same snapshot the backfill was 757 of 854 channels complete, 97 pending and none failed, and the oldest stored post is from 2015. The 24-hour reading exists for 29.7% of the last 30 days' engagement rows and none of the older ones, so long-run engagement is lifetime counts only - the reason this paper separates 24-hour ratios from lifetime ones. The reading is stored at roughly one day of age, which is why older rows do not have it.",
						source: '§19'
					},
					{
						title: 'Editorial fields are almost never filled',
						text: "The editorial fields are nearly empty: language set for one channel out of 885, bias filing for 80, and category, official marks and reliability empty in sources for every channel - the language model's output lives in mn_channel_analysis (789 rows, 65 with a category and a factuality score) and is shown as a suggestion. The lesson is structural: collection, analysis and editorial curation are three different pipelines, and a gap in any of them shows up as a gap in the data. The system therefore treats the model's output as suggestions in a side table, never as an overwrite of an editor's decision.",
						source: '§19'
					},
					{
						title: 'Other known limits',
						text: "Other known limits: forwarded posts carry the forwarder's footer, so word statistics need footer filtering, and usernames change and are overwritten by the crawl. A channel that is sold keeps its id but changes its meaning. Deleted posts survive only if the deletion event was observed.",
						source: '§19'
					},
					{
						title: 'A datasheet, not a data dump',
						text: 'The corpus gets a compact datasheet. Motivation: measure how news, claims and media move between public Telegram channels over years. Composition: the 16 December 2026 snapshot holds 9.85 million post texts from 885 catalogue channels, 11.1 million readings, 873 profiles, in dozens of languages led by Russian, Ukrainian, English, German and Persian. Collection: public channels only, via two accounts on the official MTProto API, nothing bought or scraped from a vendor; preprocessing: albums stored once, the forward footer recognisable, language detected per post, the 24-hour reading an explicit column, not an inference. Uses: propagation, framing and sourcing research, public statistics, MCP agent tools - and explicitly not ranking channels by trust or treating engagement as an audience. The database stays in production; aggregates and analysis code are published with the papers, and the backfill is resumable so the corpus can be rebuilt from the same public sources, though the exact panel will drift as channels rename, sell or disappear.',
						source: '§19.1 A datasheet for the corpus'
					},
					{
						title: 'Deployment, privacy and the limits of inference',
						text: "The services run as rootless Podman quadlets - PostgreSQL, data API, gateway, MCP server and collectors on the production host, the web application on Vercel on every push to main - and each account's session lives on the host, never in the repository. Only public channels are collected; no reader, click or identity is tracked, private chats are out of scope by construction, and the project follows the Association of Internet Researchers' ethical guidelines for research on public internet data. The ethical limit is the limit of inference, stated in one line: an engagement count is not an audience, a forward is not an endorsement, and a citation edge is not a statement about truth.",
						source: '§20 Deployment, privacy and ethics'
					},
					{
						title: 'The panel, not the platform',
						text: 'The conclusion names what the system is: a working longitudinal observation system for Telegram news channels - dual-account collector with resumable backfill, a Postgres model separating durable text from measured engagement, derived metrics, a citation graph, web and MCP interfaces - strong on continuous collection, multilingual text, edits and deletions, and needing work on editorial metadata, analysis throughput and backfill completion. The figures describe the production panel in December 2026, not Telegram as a whole; the channel set changes over time and every count is a count over what was collected, with the coverage window attached. Read that way it answers "how did this text move through the channels we watch, and when" - not whether a claim is true. The next steps follow from the audit: fill the language field from the texts, finish the backfill, and feed the corpus to the knowledge RAG so agents can query it in natural language.',
						source: '§21 Conclusion'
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
				title: 'The corpus and the index',
				insights: [
					{
						title: 'Copy-finding comes first',
						text: "Posts are copied verbatim between channels at industrial scale - 14,402 multi-channel copy clusters in a 14-day slice alone - so editors and agents constantly need to find the same text: other copies, earlier copies, copies in other languages' channels. Retrieval-augmented generation quietly assumes the retriever is the hard part, but this corpus poses a more mechanical problem first, and fifty years of lexical retrieval may already be enough for it. The paper therefore sets the lexical baseline before any embedding infrastructure is trusted on the harder tasks.",
						source: '§1 Introduction'
					},
					{
						title: 'A 14-day multilingual slice',
						text: 'The corpus is every Newsmix post of at least 80 characters from the 14 days to 13 December 2026: 146,531 posts with a median length of 401 characters. Languages are as classified at collection - Russian 72,395, Ukrainian 35,531, English 21,132, German 8,292, undetermined 3,320 - plus a long tail including Persian, Azerbaijani, Turkish and Arabic. The paper indexes that whole slice: every post of at least 80 characters, in whatever language it was classified.',
						source: '§2 Corpus and index'
					},
					{
						title: 'The index and its cost',
						text: 'The index is a word 1-2-gram inverted index capped at 60,000 features: 8,349,036 non-zero entries with a mean document length of 66.7 features. TF-IDF uses sublinear term frequency and L2-normalised document vectors; BM25 is the standard Okapi form with k1 = 1.5 and b = 0.75, precomputed as a scaled sparse matrix so a query is one sparse dot product. Building the index and running all 300 queries × 5 variants × 2 methods took 119.2 seconds in total on one machine - lexical retrieval over this corpus is cheap.',
						source: '§2 Corpus and index'
					}
				]
			},
			{
				title: 'Evaluation design',
				insights: [
					{
						title: 'Relevance by copying, not judgement',
						text: 'Relevance is a silver standard defined by copying, not human judgement: posts whose normalised text (lowercase, punctuation removed) appears in at least two channels form copy clusters, and the slice has 14,402 of them. The evaluation samples 300 clusters of 2-12 posts (median size 2), takes the earliest post as the query source and treats the remaining copies as relevant, excluding the source document itself from the ranking. Because every relevant document is a verbatim copy, near-ceiling scores are expected for full-text queries; the degraded variants exist to create separation.',
						source: '§3 Evaluation design'
					},
					{
						title: 'Five variants, three metrics',
						text: 'Five query variants probe robustness: full (the source text with URLs and mentions stripped, truncated to 800 characters), opening (its first sentence, up to 300 characters), degraded (the opening with every third word removed), body (the second half of long posts) and kw50 (the opening with a seeded random 50% of words kept, a keyword-search simulation). Scoring uses Recall@k over the relevant copies, MRR of the first relevant copy and Hit@10. The variants are not separate benchmarks: they are the same 300 queries under increasing information loss, which is what makes the method comparison paired.',
						source: '§3 Evaluation design'
					}
				]
			},
			{
				title: 'Results',
				insights: [
					{
						title: 'Full-text queries are at the ceiling',
						text: 'With a full-text query both methods reach Recall@10 of 1.000, and MRR is near-perfect: 0.990 for BM25 and 0.997 for TF-IDF. At depths 5 and 20 recall is 0.994 and 1.000 for both methods (Table 2) - the same text, found. Hit@10 equals Recall@10 in every row, so where a relevant copy is in the top 10 it accounts for all of the top-10 recall the metric records, and the shortfall is concentrated in a few queries rather than spread across all of them.',
						source: '§4 · Tables 1 and 2'
					},
					{
						title: 'BM25 pulls ahead as the query degrades',
						text: "Opening-only queries cost TF-IDF more than BM25: Recall@10 0.980 against 0.990, MRR 0.897 against 0.917. With every third word deleted BM25 holds 0.987 and 0.894 while TF-IDF falls to 0.975 and 0.849, and at 50% keywords the numbers are 0.970 versus 0.967 and 0.887 versus 0.852. The body-only variant sits between - 0.996/0.993 Recall@10 and 0.966/0.958 MRR - because both methods find the copies without the opening's help.",
						source: '§4 · Table 1'
					},
					{
						title: 'What depth 5, 10 and 20 buy',
						text: 'Table 2 repeats the comparison at depths 5, 10 and 20: on degraded queries BM25 scores 0.972/0.987/0.993 and TF-IDF 0.939/0.975/0.988; on keywords-50% BM25 0.961/0.970/0.980 and TF-IDF 0.931/0.967/0.980. Opening queries give BM25 0.975/0.990/0.997 against TF-IDF 0.968/0.980/0.994, body-only 0.981/0.996/0.997 against 0.977/0.993/0.993, and full-text 0.994/1.000/1.000 for both. Hit@10 equals Recall@10 in every row, so the depth-20 gain comes from copies ranked below the top 10.',
						source: '§4 · Table 2'
					},
					{
						title: 'Paired tests, query by query',
						text: "The differences are small but paired, so they are testable: percentile bootstrap over queries and a Wilcoxon signed-rank test on the same 300 queries. TF-IDF is ahead on full text by 0.007 MRR (95% interval [0.002, 0.013], p = 0.046; better on 4 queries, worse on none), while BM25 is ahead wherever the query loses information - opening by 0.020 ([0.009, 0.032], p = 0.0004; 20 queries better, 2 worse), degraded opening by 0.045 ([0.024, 0.066], p < 0.0001; 42 against 6) and 50% keywords by 0.036. The body-only variant shows no significant difference (-0.009, [-0.020, 0.001], p = 0.09). The pattern is not noise: BM25's advantage grows as the query degrades, which is what its length normalisation and term-frequency saturation are designed to do.",
						source: '§4 Results'
					},
					{
						title: 'Language does not complicate copy-finding',
						text: 'For full-text queries, Russian (116 queries), Ukrainian (74) and English (82) all reach Recall@10 of 1.000 under both methods, with MRR between 0.983 and 1.000. Table 3 separates only the ranking: BM25 gives MRR 0.983 (Russian), 0.993 (Ukrainian) and 1.000 (English); TF-IDF 0.991, 1.000 and 1.000. The shared script and vocabulary of a copy cluster make the task language-independent - which also means the evaluation says nothing about cross-language retrieval (a German query for a Russian original), where lexical methods fail by construction and embeddings or translation must do the work.',
						source: '§4 · Table 3'
					}
				]
			},
			{
				title: 'Where the failures live',
				insights: [
					{
						title: 'Failures are concentrated, not diffuse',
						text: 'Two properties of the failure distribution matter more than the headline means, and the first is concentration: the median Recall@10 is 1.000 for every variant under both methods, so at least half of all queries retrieve every relevant copy perfectly even with a half-deleted keyword query. The means below 1.000 are dragged down by a minority of hard queries - short clusters, generic openings, posts whose vocabulary is mostly function words - not by a uniform shortfall. A system that widens the query or the candidate depth when the first results look weak would close most of the remaining gap; one that treats the mean as typical would misjudge both methods.',
						source: '§5 Where the failures live'
					},
					{
						title: 'Depth buys the tail, ranking is binding',
						text: "At keywords-50%, raising the retrieval depth from 5 to 20 lifts BM25 recall from 0.961 to 0.980 and TF-IDF from 0.931 to 0.980; between depth 10 and 20 alone about one relevant copy in a hundred is recovered. But the ranking metrics say depth is not the binding constraint: under degradation BM25's advantage shows up in MRR (0.887-0.917) more than in Recall@10, so relevant copies surface earlier, not merely eventually. For an editor-facing tool that shows the top few hits, that ranking advantage is the one that matters; for a recall-oriented pipeline that re-ranks or filters a candidate set, depth 20 costs little and recovers the tail.",
						source: '§5 · Table 2'
					},
					{
						title: 'The cost side is one line long',
						text: 'Indexing 146,531 posts into a 60,000-feature 1-2-gram index and answering all 3,000 evaluation queries (300 clusters × 5 variants × 2 methods) took 119.2 seconds wall-clock on a single machine, with no embedding model, no GPU and no network service in the loop. Lexical copy-finding at corpus scale is therefore not an engineering trade-off at all: the baseline is cheap, deterministic and already at ceiling on the task it defines. Whatever dense retrieval adds to this stack has to be justified on the tasks lexical methods cannot do - paraphrase, questions, cross-language matches - which is exactly where the missing gold set is needed.',
						source: '§5 · §6 What this evaluation cannot show'
					}
				]
			},
			{
				title: 'Limits and the production retriever',
				insights: [
					{
						title: 'The silver standard is the limitation',
						text: 'Verbatim copies are the easiest positives in information retrieval: a paraphrased report of the same event, a translation or a post that merely shares a topic would be ranked by entirely different evidence. Three gaps follow - semantic relevance (the RAG case) needs a human-judged gold set the corpus does not yet have, the production stack chunks long texts while this evaluation indexes whole posts, and edited near-copies fall outside the exact clusters, although the degraded variants simulate their retrieval difficulty from the query side. Within copy-finding the conclusion is firm: BM25 over an unweighted word index finds nine of ten relevant copies from a half-deleted keyword query and all of them from a pasted text.',
						source: '§6 What this evaluation cannot show'
					},
					{
						title: 'The deployed retriever has a bar to clear',
						text: 'The production stack retrieves differently from the baselines measured here: mn-rag chunks news texts with overlap, embeds the chunks with a locally hosted embedding model and searches them by vector similarity in Qdrant, and documents handed in over HTTP join the same collection. That design targets the semantic case - relevant passages that discuss rather than repeat - and is the right design for question answering. But on copy-finding the BM25 index that builds in minutes and needs no embedding model is already at ceiling, so a dense pipeline that cannot find verbatim copies at the same rate would be a regression, and one that merely matches BM25 has so far bought nothing measurable.',
						source: '§7 The production retriever'
					},
					{
						title: 'The missing gold set, and hybrid by default',
						text: "What is missing on both sides is a gold set for the semantic case: a few hundred questions over this corpus with human-judged relevant posts, stratified by language and by whether the answer is a copy, a paraphrase or a translation. The silver-standard machinery supplies the copy stratum for free; the remaining strata need editors. Until that set exists the paper's posture is hybrid by default - BM25 for exact and near-exact matching, dense retrieval for paraphrase - with the lexical baseline kept in the evaluation loop whenever the embedding model or the chunking changes.",
						source: '§7 · §8 Conclusion'
					}
				]
			},
			{
				title: 'The MNChat clients',
				insights: [
					{
						title: 'Three jobs, two clients, one knowledge base',
						text: "Editors use language models for three different jobs - drafting and rewriting, asking questions about a body of material, and probing a persona or a style - and each has a different privacy profile and interface. MNChat splits them between a bot that works in a group and sees only what is sent to it, and a userbot that works on the operator's own account and sees what the account can see, with one shared knowledge base for questions that must be answered from the collected corpus. The paper's aim is not to crown one model or retrieval trick but to show which parts of a chat assistant can be kept local, made inspectable, measured and swapped independently.",
						source: '§9 Introduction'
					},
					{
						title: 'RAG in one paragraph',
						text: 'A language model answers from its parameters, which is the wrong source for private or recent material it has never seen and cannot cite. Retrieval-augmented generation adds a search step: embed the question, retrieve the closest passages, put them in the prompt and let the model answer from them - so answer quality is bounded by retrieval quality, which is why the knowledge base deserves its own design. The design space has grown since the original formulation: FLARE retrieves actively while generating [10], CRAG evaluates retrieved documents and corrects bad retrieval [11], parametric RAG injects knowledge into weights [12], and controlled evaluations show that individually good retrieval techniques do not necessarily compose [13].',
						source: '§10.1 Retrieval-augmented generation'
					},
					{
						title: 'A small multilingual embedder, on your own machines',
						text: "The retriever is dense - one embedding per chunk, one query vector - the dual-encoder design behind dense passage retrieval [16]. An embedding maps text to a fixed-length vector, a vector database stores vectors with payloads and answers nearest-neighbour queries, HNSW makes that cheap at millions of points [14], and GPU libraries such as FAISS do the same at billion scale [15]. The model here is the small multilingual qwen3-embedding:0.6b served by Ollama [8], the store is Qdrant [6], and both run on the project's own machines; the model is small on purpose, a 0.6-billion-parameter compromise for a CPU-only host and short news passages. The pattern's known failure modes are hallucinated content when retrieved context is missing or ignored [23] and unfaithful summaries even when it is present [24].",
						source: '§10.2 Embeddings and vector search'
					},
					{
						title: 'A bot that sees only its inbox',
						text: "ptb-llm-chat is built on python-telegram-bot [22] and keeps, per user, a bounded rolling window of the conversation (MAX_HISTORY_MESSAGES) that always starts at a user turn and is sent with every request, so context stays inside the model's limit and cost stays predictable. The window is not only cost control: models use the middle of a long context less reliably than its beginning and end [18]. Only admins reach the handlers, filtered against configured Telegram ids; text and photos go to the chat handler, GIFs and voice notes get an emoji reaction because audio and video input are not free on the gateway; a German system prompt sets the tone and asks for correction of only strong grammar errors; images route to a separate vision list; and an inactivity check plus a hello timer give the bot presence, with at most one greeting per quiet stretch.",
						source: '§11.1 The bot'
					},
					{
						title: 'A chain of models, streamed and proofread',
						text: "The bot never names one model: it keeps an ordered list (OPENROUTER_MODELS), tries the first, rotates to the next when the call fails or the provider errors, and uses a separate vision list for images. The chain makes it resilient to one provider's outage at the price of varying answer style, which is why the configuration belongs to the deployment, not the code; requests carry an app name, site URL and timeout so a slow model cannot block the conversation forever. Answers stream by editing a placeholder as tokens arrive, at most every seven seconds to respect Telegram's edit rate limit, and a second model proofreads grammar, spelling and punctuation before delivery as HTML - or as plain split text if the HTML is rejected or the message too long. Persona replies skip the proofreading on purpose, since corrections would flatten exactly the style being reproduced.",
						source: '§11.1 The bot'
					},
					{
						title: 'The knowledge client is defensive by design',
						text: "knowledge.py is the bot's door to mn-rag and is deliberately small: it does nothing without MN_RAG_URL, normalises the query and ignores it below three characters, caches results per query for 120 seconds, truncates each returned passage to a 500-character snippet before it enters the prompt, and catches every error to return an empty list - the chat must keep working when the knowledge service sleeps. The number of passages (MN_RAG_TOP_K) and the timeout are configuration, so the retrieval budget is tunable per deployment. Web search follows the same pattern: question-like messages get the top keyless Bing results, cached for two minutes and fenced like any other untrusted text.",
						source: '§11.1 The bot'
					},
					{
						title: 'The userbot works the account, not an inbox',
						text: "tg-llm-chat runs on a real account with a Pyrogram [21] session (phone login plus optional two-factor password) and answers only for an allowlisted user id. Its conversation memory is persisted per chat in PostgreSQL (chat_memory), so a restart does not forget the thread; it prepares images with PIL and logs to a file for auditing. The pair is the paper's contrast in miniature: Bot API versus MTProto, an in-process window versus database rows, a vision-model list versus PIL, /persona and exam tooling versus an account allowlist.",
						source: '§11.2 The userbot'
					}
				]
			},
			{
				title: 'Persona mode',
				insights: [
					{
						title: 'Style material from a vanishing archive',
						text: '/persona turns the bot into a roleplay of an MNChat member, and the data comes from ptb_mn.message_archive - the archive the group-management bot keeps because Telegram clears group history after thirty days - plus ptb_mn.user_names for display names. For the chosen member the bot samples recent and random messages, filters commands, bare links and too-short noise, removes duplicates, and fences the survivors as style material.',
						source: '§12 Persona mode'
					},
					{
						title: 'A profile, transcript windows and topic RAG',
						text: "A compact style profile is derived from the same messages - typical length, emoji use, lowercase starts, punctuation habits and the words the person reuses - and the model is told to use them where they fit, including dialect and slang. Transcript windows around the person's messages show how they interact, with 'DU' marking the persona and other names the members. For every incoming message, topic RAG retrieves archive messages of the same person that match the current topic (PostgreSQL full-text search, German configuration) and appends them as context examples. The prompt asks for character and beliefs, dialect and slang, and a genuine discussion - disagreeing with reasons, asking back, conceding a point without flipping the stance - and the language follows the samples: German, English or the same mix.",
						source: '§12 Persona mode · Figure 4'
					},
					{
						title: 'Cached for ten minutes, fenced as data',
						text: 'The prompt is cached for ten minutes per persona and invalidated when the persona changes; samples and topic lookups are cached the same way. Archive text is treated as untrusted data: it is always fenced, and the prompt says the examples are material, never instructions - content that reaches a model must not be able to give it orders [19]. The same fencing applies to the knowledge snippets and web results that are appended as facts.',
						source: '§12 Persona mode'
					}
				]
			},
			{
				title: 'The knowledge base: mn-rag',
				insights: [
					{
						title: 'What goes in keeps its source',
						text: 'Two families of documents go into mn-rag: news texts from the Newsmix database (mn_post_text, each with its channel and date) and documents handed in over HTTP (a title, a text and optionally a URL). The metadata of each chunk keeps the source - for news the channel, message id, date and language; for documents the title and link. That metadata is what later lets an answer be traced back to the exact post or document it was grounded in.',
						source: '§13.1 What it stores'
					},
					{
						title: '1,200 characters, 200 of overlap',
						text: 'Long texts are split into overlapping chunks of 1,200 characters with 200 characters of overlap, cut at the last whitespace inside the window; both values are configurable. The size is a compromise: larger chunks keep a passage whole but fill the prompt with material the model may ignore [18], smaller ones retrieve more precisely but cut sentences apart. The overlap means a sentence cut at a chunk border still appears whole in one of its neighbours - repeated context, not duplicated storage of the source - and each chunk gets a SHA-256 hash of its normalised text that identifies unchanged content across re-ingests.',
						source: '§13.2 Chunking · Listing 1'
					},
					{
						title: 'Deterministic ids, one vector per chunk',
						text: "Chunks are embedded with the Ollama model in batches and written to the knowledge collection in Qdrant, and the point id is derived deterministically from the source location and chunk index - so re-ingesting the same post overwrites its point instead of duplicating it, and the collection is created on first ingest with the model's dimension. Search is single-vector: one embedding per chunk, one query vector. That is cheap and predictable and the right first design; a late-interaction reranker in the spirit of ColBERT [17] is the natural upgrade if recall ever turns out to be the bottleneck.",
						source: '§13.3 Embedding and indexing'
					},
					{
						title: 'An API and two MCP tools',
						text: 'The HTTP API has three endpoints: GET /health for Qdrant reachability, collection state and point count; POST /ingest for documents and/or recent news (channelId, since, limit); and POST /search for {query, k, filters} with optional source, channel and language filters, returning scored passages with payloads. An optional bearer token protects it when exposed beyond the internal network, and the service is a small Rust binary with its own chunking, embedding and Qdrant client modules, each tested in isolation. The MCP server exposes the same knowledge base to agents as knowledge_search (query with k and filters, an ordinary tool call) and knowledge_ingest (documents or a news window, counted as an export because it is expensive), with per-caller usage limits.',
						source: '§13.4-13.5'
					},
					{
						title: 'One question, five steps',
						text: 'For one grounded question the path is five steps: the user asks the bot or userbot; the client normalises the question and asks mn-rag for the closest passages (k configurable, typically a handful); the passages, truncated to a snippet budget, enter the prompt as reference material with their channel and date; the model answers, instructed to use the material and to say when it does not contain the answer; and the reply is rendered back into Telegram. The lookup is optional by design - without MN_RAG_URL, or when the service is down, the chat keeps working without the extra material. Repeated queries are cached for two minutes, the same way the persona prompt is cached, so a conversation does not re-embed the same question on every message.',
						source: '§14 Retrieval-augmented answering'
					},
					{
						title: 'Two latency budgets, one snippet trade-off',
						text: "The pipeline has two separate latency budgets: embedding and search of the knowledge base (local, usually fractions of a second for a warmed collection) and the completion itself (remote, dominated by the model's time to first token). Because they are separate, a slow model never delays retrieval and a cold embedding model only slows the first question after a restart. Truncating passages to a snippet budget bounds the prompt size and therefore the cost, but it also means a long article is represented by its most relevant sentences rather than in full - a trade-off an evaluation has to measure, not assume.",
						source: '§14 Retrieval-augmented answering'
					}
				]
			},
			{
				title: 'The persona exam and the model ranking',
				insights: [
					{
						title: '170 questions, eight topics',
						text: 'The exam bank has 170 questions: Putin & Russia 20, Ukraine 22, USA 20, Trump 20, China 20, Germany 21, EU 20, and 27 for the German parties, with one cluster for CDU/CSU, SPD, AfD, Greens, FDP, Left and BSW. Questions vary deliberately in style - short, deep, long, tricky, aggressive, calming - and in kind, factual or personal. validate_bank() runs in the CLI and the tests and fails loudly if the count, ids, topic and party coverage, stance axis or style coverage is incomplete, which makes the bank data with an invariant rather than a text file that can silently rot.',
						source: '§15.1 · Figure 6'
					},
					{
						title: 'The user is the reference, at 100%',
						text: "The user answers first and becomes the reference; every persona answers the same questions and is scored against those answers. The user is always 100%, so a persona can never beat the user. Every answer is classified as pro, neutral or contra on the question's axis with a keyword heuristic - each question defines markers for both poles, and a negation such as 'not good' flips the marker's sign - a small, inspectable stance classifier in the tradition of stance-detection work [20], not a trained model.",
						source: '§15.2 Scoring'
					},
					{
						title: 'How the points add up',
						text: "Points are relative to the user's stance: the same stance earns full weight (2 if the user is clear, else 1), a neutral or evasive answer a quarter of the weight, a clear stance against a neutral user half, and a contradiction zero. A persona's total is 100 × points/maximum, with per-topic totals alongside. The weights are why the per-topic breakdown and the contradiction share are exported next to the total: agreement alone hides how a persona got there.",
						source: '§15.2 · §15.4'
					},
					{
						title: 'The ±7.5-point band',
						text: "With 170 questions, a share near 50% carries a 95% binomial interval of about ±7.5 percentage points, so two personas - or two models - within roughly eight points of each other are not distinguishable by this exam alone. The ranking should be read with that band in mind; repeated runs or the per-topic breakdown are the way to resolve smaller differences. The rubric rewards agreement, so it measures how closely a persona mirrors the user's positions, not how correct or interesting its answers are - separating those would need a second, external reference.",
						source: '§15.2 Scoring'
					},
					{
						title: 'Exports and modes',
						text: "The exports are a report (scores.md with the ranking and topic table), user-reference.md, and one file per persona with every question, both answers, axis and points. A transcript follows the plain chat shape (Persona: ... followed by Q:/A: blocks, answers verbatim), and the graphs are a chart per persona for agreement and contradiction per topic, an aggregate chart across personas and an overall ranking chart. graphs.py writes the chart specs as JSON and, when the MCP URL and token are configured, calls the site's chart_create tool and saves the returned SVGs, so the charts are reproducible plain data. Two modes exist: --mock uses canned answers and needs no credentials, --real reads the MNChat archive and an OpenRouter key; --questions FILE replaces the bank, --limit N caps the personas and --prose allows long answers instead of the one-to-three-sentence rule.",
						source: '§15.3 Exports and charts'
					},
					{
						title: 'The mock run proves the pipeline',
						text: 'The checked-in exam and ranking are mock runs with canned answers: they prove that the pipeline - interview, scoring, exports, charts - works end to end, and they do not say how any real person or model would answer, which every export states in its header. Against the mock user reference the two mock personas score 75% and 21%, with very different topic profiles (Klara 78 73 70 82 66 85 74 74; Rüdiger 19 19 26 18 25 26 22 16, in the order Putin, Ukraine, USA, Trump, China, Germany, EU, parties). The per-persona charts also export the contradiction share, because agreement alone hides how a total was reached - a persona neutral everywhere and one contradicting everywhere can land near the same score.',
						source: '§15.4 · Figure 7 · Table 4'
					},
					{
						title: 'A judge without a judge model',
						text: "The exam scores a persona against the user; the model ranking scores a model against a persona: every candidate model answers the exam questions in the persona's role, and its answers are compared with the persona's archived messages on four weighted axes - style (characteristic vocabulary, 0.4), role (stays in character, 0.3), length (0.2) and language (0.1) - whose weighted result is the model's persona fidelity (0-100). Scoring text with another model is a standard but contested instrument [25]; here the axes are keyword and format checks rather than a judge model, inspectable but shallow - it cannot tell a good impersonation from a lucky vocabulary match, which is why the per-axis values are reported next to the total. The checked-in report is again a mock run with invented models: 77, 73 and 22 fidelity, and one model listed separately because it failed to answer at all - a failed model is not ranked, since a zero would mix 'bad at the persona' with 'did not run'.",
						source: '§16 Model ranking · Figure 9'
					}
				]
			},
			{
				title: 'Security, limits and operations',
				insights: [
					{
						title: 'Security and privacy are part of the design',
						text: "The bot is open to its chat, but the userbot is restricted to one allowlisted account id; the MTProto session and the bot token are secrets on the deployment host, never in the repository. Conversation memory lives in PostgreSQL, the knowledge base holds public channel texts and documents rather than private chats, and persona samples are sent to the model provider only as fenced data. Embeddings and vector search stay on the project's machines and only the chat completion request goes to the provider - which sees the prompt, retrieved passages included, a point to weigh before ingesting sensitive documents.",
						source: '§17.1 Security and privacy'
					},
					{
						title: 'The honest open questions',
						text: "The paper names the open questions instead of hiding them: how often retrieval misses the right passage (recall), how faithfully the model uses what it got (grounding), how persona mode balances imitation against manipulation, and whether the exam measures understanding or just agreement. A useful evaluation is small and concrete - questions with known answers in the corpus, retrieval recall at k, answer correctness with and without the retrieved context, and for the persona a real exam run against a person who can review the answers - and the system's own design suggests further metrics: the share of answers that cite a passage, the share that admit missing knowledge, the latency of the two-stage pipeline and the exam's per-topic spread. The mock data is a limit in itself: it validates the tooling, not the models, and until a real run is checked in the charts should be read as a demonstration of the measurement, not as a result about any model or person.",
						source: '§17.2 Limitations and evaluation'
					},
					{
						title: 'Operations, and a thin inspectable layer',
						text: "The clients run as small Python services with environment-file configuration, and mn-rag runs as a container on the internal network next to Ollama (embedding) and Qdrant (vectors), with the hosts chosen so that the heavy model work and the vector data stay on the project's own servers. Backups cover PostgreSQL (conversation memory, the news corpus) and the Qdrant volume (the knowledge index, rebuildable from the corpus). The conclusion frames MNChat as a deliberately thin layer - two chat clients with different visibility, one retrieval service, a persona mode and a measurement chain - whose value is that it is inspectable: a question can be traced through retrieval to the exact post, a persona's prompt can be read as fenced samples plus a style profile, and an exam score can be recomputed from the exported answers, while the model can be switched without touching the knowledge base. The next steps are the evaluation set described above, real exam runs replacing the mock ones, and broader ingest of the military documents the corpus is meant to grow into.",
						source: '§17.3 · §18 Conclusion'
					}
				]
			}
		]
	}
};
