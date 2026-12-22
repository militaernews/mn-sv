# Literature review: Telegram, wartime propaganda and talking points in the Russia-Ukraine war

## 1. Overview

Telegram is the central wartime information infrastructure for both Russia and Ukraine, used by official channels, military bloggers and community chats (Ghasiya & Sasahara 2023; Bawa et al. 2025). Comparative studies find that Russian state channels keep a stable military-technical and anti-Western frame, while Ukrainian official channels shift from invasion warnings to humanitarian tragedy, war crimes and an essentialized enemy image (Ptaszek et al. 2023). Pro-Russian and pro-Ukrainian communities also diverge in how their narratives evolve (Gerard et al. 2025). The ecosystem is hybrid: Russian outlets both push content to Telegram and source material from it (Hanley & Durumeric 2023), and covert networks attempt to reach Ukrainian audiences through apparently Ukrainian channels (Kyrychenko et al. 2025). Documented talking points include imperial-identity and denazification/genocide discourse (Tolz & Hutchings 2023), the "special military operation" euphemism (Vestel & Degaetano-Ortlieb 2025), biolabs claims (Alieva et al. 2022) and Mariupol framing (Tschirky & Makhortykh 2023). Methods range from codebook content analysis to topic modelling, propaganda and stance classifiers, and network analysis (Schulze et al. 2022; Da San Martino et al. 2020; Li et al. 2023; Hoseini et al. 2024). Group-chat research, the closest analogue to MNChat-style community chats, studies participation and propagation more than the reception of war talking points (Paoletti et al. 2025), and evidence on belief comes mostly from pre-war surveys (Erlich & Garner 2021). The main gap is longitudinal, cross-channel work connecting message production, amplification and community-chat reception.

## 2. References

All entries verified against Crossref, OpenAlex or arXiv records.

**[1] Alieva, I., Ng, L. H. X., & Carley, K. M. (2022).** Investigating the Spread of Russian Disinformation about Biolabs in Ukraine on Twitter Using Social Network Analysis. _2022 IEEE International Conference on Big Data (BigData)_, 1770-1775. https://doi.org/10.1109/BigData55660.2022.10020223
Traces the biolabs/bio-weapons narrative launched by the Russian government and state media in English- and Russian-language Twitter data. Influence metrics, coordination analysis, Leiden clustering and qualitative reading reveal coordinated inauthentic amplification alongside organic spread by anti-vaccine and conservative communities. (Talking points: biolabs, US bio-weapons; methods: network, coordination and clustering analysis - on Twitter, not Telegram.)

**[2] Bareikytė, M., & Makhortykh, M. (2024).** Digitally witnessable war from pereklychka to propaganda: Unfolding Telegram communication during Russia's war in Ukraine. _Media, War & Conflict, 18_(3), 348-365. https://doi.org/10.1177/17506352241255890
A longitudinal mixed-method reading of 2,000+ messages from a 150,000-user channel devoted to one occupied Ukrainian city. Witnessing practices shift across occupation periods, from roll-call (_pereklychka_) exchanges to propaganda, grounding the concept of the "digitally witnessable war" and its polyvocality. (Talking points: occupation communication; methods: longitudinal qualitative/mixed analysis of a chat.)

**[3] Bawa, A., Kursuncu, U., Achilov, D., Shalin, V. L., Agarwal, N., & Akbas, E. (2025).** Telegram as a Battlefield: Kremlin-Related Communications During the Russia-Ukraine Conflict. _Proceedings of the International AAAI Conference on Web and Social Media, 19_. https://doi.org/10.1609/icwsm.v19i1.35939
Releases a dataset spanning a year before and after the invasion: 404 pro-Kremlin channels (4,109,645 posts) and 114 anti-Kremlin channels (1,117,768 posts). Pro-Kremlin channels spread narratives and potential misinformation; anti-Kremlin ones circulate war footage, troop movements, shelter maps and air-raid warnings. (Talking points: both-side ecosystems; methods: dataset construction and channel characterization.)

**[4] Da San Martino, G., Barrón-Cedeño, A., Wachsmuth, H., Petrov, R., & Nakov, P. (2020).** SemEval-2020 Task 11: Detection of Propaganda Techniques in News Articles. _Proceedings of the Fourteenth Workshop on Semantic Evaluation (SemEval-2020)_, 1377-1414. https://doi.org/10.18653/v1/2020.semeval-1.186
The reference shared task for computational propaganda analysis: span identification plus classification into 14 propaganda techniques. 250 teams registered, 44 submitted, and Transformer ensembles performed best. (Methods: technique-level annotation and detection conventions.)

**[5] Erlich, A., & Garner, C. (2021).** Is pro-Kremlin Disinformation Effective? Evidence from Ukraine. _The International Journal of Press/Politics, 28_(1), 5-28. https://doi.org/10.1177/19401612211045221
Uses two 2019 surveys in Ukraine (online and face-to-face) to test whether residents distinguish pro-Kremlin disinformation from true statements. On average they can, but many remain uncertain; economic claims are believed more than political, historical or military ones, and partisan or ethnolinguistic ties to Russia predict greater belief. (Talking points: reception of pro-Kremlin claims; methods: surveys.)

**[6] Gerard, P. D., Volkova, S., Penafiel, L., Lerman, K., & Weninger, T. (2025).** Modeling Information Narrative Evolution on Telegram During the Russia-Ukraine War. _Proceedings of the International AAAI Conference on Web and Social Media, 19_(1), 602-614. https://doi.org/10.1609/icwsm.v19i1.35834
Compares pro-Russian and pro-Ukrainian Telegram communities over the first three months of the invasion. The authors model narrative evolution and its driving mechanisms, finding substantial cross-camp differences in narratives and perceptions and identifying themes that shaped spread. (Talking points: both sides; methods: computational discourse analysis and narrative-evolution modelling.)

**[7] Ghasiya, P., & Sasahara, K. (2023).** Messaging strategies of Ukraine and Russia on Telegram during the 2022 Russian invasion of Ukraine. _First Monday, 28_(8). https://doi.org/10.5210/fm.v28i8.12873
Analyses 37,172 posts from @UkraineNow, Zelenskyy's official channel and @rt_russian. UkraineNow focused on invasion news, the RT channel worked as an extension of the pro-Kremlin propaganda ecosystem, and Zelenskyy used his channel to encourage Ukrainians and build global support. (Talking points: official messaging on both sides; methods: comparative descriptive analysis.)

**[8] Hanley, H. W. A., & Durumeric, Z. (2023).** Partial Mobilization: Tracking Multilingual Information Flows Amongst Russian Media Outlets and Telegram. _arXiv:2301.10856_. https://arxiv.org/abs/2301.10856
Tracks 16 Russian media outlets and 732 Telegram channels through 2022 with MPNet embeddings, DP-means clustering and Hawkes processes. Flows are bidirectional - 2.3% to 26.7% of outlet articles discussed Telegram-originated content - and the paper measures dissemination rates during topics such as mobilization. (Talking points: mobilization; methods: embeddings, clustering, point processes.)

**[9] Hoseini, M., de Freitas Melo, P., Benevenuto, F., Feldmann, A., & Zannettou, S. (2024).** Characterizing Information Propagation in Fringe Communities on Telegram. _Proceedings of the International AAAI Conference on Web and Social Media, 18_(1), 583-595. https://doi.org/10.1609/icwsm.v18i1.31336
Uses about 140 million messages from 9,000 Telegram channels and groups to study forwarding and message lifetime. It finds extreme concentration (6% of users produce 90% of forwarded messages; 5% of channels produce 40% of forwards), mostly localized spread, and longer lifespans in busy groups than in channels.

**[10] Kyrychenko, R., Nelimarkka, M., & Weninger, T. (2025).** The Trojan Strategy: Uncovering Covert Russian Propaganda on Telegram in the Russo-Ukrainian War. _SocArXiv preprint_. https://doi.org/10.31235/osf.io/34qwd_v1
Combines network cluster analysis with computational narrative signifier analysis. It identifies a covert "Trojan Strategy": Russian channels extend their reach and enter Ukraine's media space through channels that appear Ukrainian, facilitated by Telegram policy and local communication practices. (Talking points: covert pro-Russian messaging; methods: clustering and narrative analysis.)

**[11] Li, A., Liang, B., Zhao, J., Zhang, B., Yang, M., & Xu, R. (2023).** Stance Detection on Social Media with Background Knowledge. _Proceedings of EMNLP 2023_. https://doi.org/10.18653/v1/2023.emnlp-main.972
Proposes Knowledge-Augmented Stance Detection (KASD), adding episodic knowledge (ChatGPT-filtered Wikipedia retrieval) and discourse knowledge (paraphrased hashtags and references). It achieves state-of-the-art in-target and zero-shot results on four benchmarks. (Methods: stance classification.)

**[12] Nazaruk, T. (2022).** Subscribe and Follow. Telegram and Responsive Archiving the War in Ukraine. _Sociologica, 16_(2), 217-226. https://doi.org/10.6092/issn.1971-8853/15339
A self-reflective account of a five-month Center for Urban History initiative archiving Ukrainian social-media practices, especially Telegram, during the invasion. It addresses legal and ethical complexity and argues for "responsive archiving" as a civilian research response. (Methods: digital archiving and research ethics.)

**[13] Paoletti, G., Almeida, J. M., Vassio, L., Gonçalves, M. A., & Mellia, M. (2025).** Join the Chat: How Curiosity Sparks Participation in Telegram Groups. _Proceedings of the International AAAI Conference on Web and Social Media, 19_(1), 1493-1509. https://doi.org/10.1609/icwsm.v19i1.35884
Analyses about six million messages from 29,196 users in 409 public Telegram groups, quantifying what drives participation: social influence, novelty, complexity, uncertainty and conflict. Explainable clustering and influence-network analysis show that socially stimulated users sit at the periphery while non-stimulated users are central catalysts. (Methods: clustering and network analysis.)

**[14] Ptaszek, G., Yuskiv, B., & Khomych, S. (2023).** War on frames: Text mining of conflict in Russian and Ukrainian news agency coverage on Telegram during the Russian invasion of Ukraine in 2022. _Media, War & Conflict, 17_(1), 41-61. https://doi.org/10.1177/17506352231166327
Applies verbal framing analysis with text mining to RIA Novosti and UNIAN Telegram posts from 2022. RIAN holds a stable technical frame on military affairs and international rivalry including sanctions, whereas UNIAN's moralizing frame moves from invasion talk to humanitarian tragedy, war crimes and the essentialized "rashist" enemy. (Talking points: both sides' agency framing; methods: text mining for frames.)

**[15] Schulze, H., Hohner, J., Greipl, S., Girgnhuber, M., Desta, I., & Rieger, D. (2022).** Far-right conspiracy groups on fringe platforms: a longitudinal analysis of radicalization dynamics on Telegram. _Convergence, 28_(4), 1103-1126. https://doi.org/10.1177/13548565221104977
A manual quantitative content analysis of 4,500 messages from nine German Telegram channels (QAnon, Identitarian Movement, Querdenken), March 2020-February 2021. Conspiracy narratives, anti-elitism, activism and support for violence rose together but varied by movement, supporting multi-indicator longitudinal comparison. (Methods: codebook content analysis.)

**[16] Shah, D., Ranka, H., Ng, L. H. X., & Mehta, S. (2024).** Bridging Nodes and Narrative Flows: Identifying Intervention Targets for Disinformation on Telegram. _arXiv:2411.05922_. https://arxiv.org/abs/2411.05922
Studies more than 1,740 Telegram channels and defines a multi-dimensional "bridging" metric for channels that connect isolated communities and amplify debunked misinformation. It links bridging roles to network topology around geopolitical events and proposes intervention targets. (Methods: network analysis.)

**[17] Solopova, V., Popescu, O.-I., Benzmüller, C., & Landgraf, T. (2023).** Automated multilingual detection of Pro-Kremlin propaganda in newspapers and Telegram posts. _arXiv:2301.10604_. https://arxiv.org/abs/2301.10604
Compares Transformer-based and linguistic-feature classifiers for pro-Kremlin propaganda in Ukrainian, Russian, Romanian and English articles and Telegram channels during the first month of the war. It discusses cross-genre and cross-language adaptability as well as the ethics of moderation use.

**[18] Theisen, W., Yankoski, M., Hook, K., Verdeja, E., Scheirer, W., & Weninger, T. (2024).** An Avalanche of Images on Telegram Preceded Russia's Full-Scale Invasion of Ukraine. _arXiv:2402.14947_. https://arxiv.org/abs/2402.14947
Collects 989 Russian milbloggers' post histories and finds an 8,925% rise in posts and a 5,352% rise in images in the two weeks before the invasion, including more politically salient manipulated images. The authors do not assess malice or coordination and call for research on visual media before conflict.

**[19] Tolz, V., & Hutchings, S. C. (2023).** Truth with a Z: disinformation, war in Ukraine, and Russia's contradictory discourse of imperial identity. _Post-Soviet Affairs, 39_(5), 347-365. https://doi.org/10.1080/1060586X.2023.2202581
Qualitatively analyses how Russian propaganda mobilizes long-standing identity discourses - colonialism/decolonization, imperialism, the imaginary West - to raise the "truth status" of war claims. The same floating signifiers ("the Russian world", "fascism/Nazism", "genocide") appear in opposition media with opposite meanings. (Talking points: denazification, genocide, historical identity; methods: discourse analysis.)

**[20] Treyger, E., Williams, H. J., & D'Arrigo, A. (2025).** Measuring the Reach of Russia's Propaganda in the Russia-Ukraine War. RAND Corporation. https://doi.org/10.7249/RBA3450-2
Examines how Russia's most extremist war narratives spread on social platforms, focusing on which audiences they reach and who spreads them. It adds an audience-reach perspective that content-only studies lack, though with less platform-specific mechanism than the academic studies.

**[21] Tschirky, M., & Makhortykh, M. (2023).** #Azovsteel: Comparing qualitative and quantitative approaches for studying framing of the siege of Mariupol on Twitter. _Media, War & Conflict, 17_(2), 163-178. https://doi.org/10.1177/17506352231184163
Compares qualitative content analysis and topic modelling on Twitter data about the Mariupol siege over time. Both find human-interest and conflict frames dominant but disagree on the visibility of rarer morality and responsibility frames, showing that method choice changes conclusions. (Talking points: Mariupol/Azovstal; methods: method comparison.)

**[22] Vestel, A., & Degaetano-Ortlieb, S. (2025).** From "War" to "Special Military Operation": Interpretable Detection of Linguistic Propaganda Framing in Russian Media. _Proceedings of the ICWSM Workshops (R2CASS 2025)_. https://doi.org/10.36190/2025.50
Applies Kullback-Leibler divergence to the WarMM-2022 corpus to find features distinguishing Russian state media from social media. The contrast is read as demobilization rhetoric in state media versus more mobilizational rhetoric on social media. (Talking points: the "SMO" euphemism; methods: corpus comparison.)

## 3. Methods inventory

**Manual content analysis and codebooks** (Schulze et al. 2022; Tschirky & Makhortykh 2023). _Strengths:_ interpretable, theory-driven, auditable categories. _Limitations:_ small samples, annotator subjectivity and reliability costs, heavy language expertise, poor scaling.

**Framing analysis and topic modelling** (Ptaszek et al. 2023; Gerard et al. 2025; Tschirky & Makhortykh 2023). _Strengths:_ scale and discovery of unanticipated themes. _Limitations:_ topics are not frames; results depend on preprocessing and hyperparameters; short posts, irony and multilingual mixing degrade quality.

**Corpus comparison with interpretable divergence** (Vestel & Degaetano-Ortlieb 2025). _Strengths:_ transparent and reproducible, shows which words mark a style. _Limitations:_ genre confounds (state vs. social media), little semantic context.

**Supervised classification of propaganda and stance** (Da San Martino et al. 2020; Solopova et al. 2023; Li et al. 2023). _Strengths:_ reusable, scalable, multilingual. _Limitations:_ annotation scarcity and label noise, domain/language shift, adversarial drift, opacity of LLM-assisted labels, ethical risk of misclassifying satire or dissent.

**Embeddings, clustering and point processes** (Hanley & Durumeric 2023). _Strengths:_ tracks semantic flows and timing between media and Telegram. _Limitations:_ semantic drift, causal ambiguity, dependence on collection completeness.

**Network and coordination analysis** (Hoseini et al. 2024; Shah et al. 2024; Kyrychenko et al. 2025; Alieva et al. 2022). _Strengths:_ exposes amplification hubs, bridging channels and coordinated campaigns invisible to content analysis. _Limitations:_ forwarding is not influence, private chats are invisible, bot/coordination inference is error-prone.

**Large-scale descriptive datasets** (Bawa et al. 2025; Theisen et al. 2024; Paoletti et al. 2025). _Strengths:_ ecosystem-level baselines and reusable data. _Limitations:_ descriptive rather than explanatory, sensitive to collection artifacts and deletions.

**Surveys** (Erlich & Garner 2021). _Strengths:_ the only direct evidence on belief in pro-Kremlin claims. _Limitations:_ self-report, not tied to Telegram exposure, and pre-war.

**Digital archiving and ethics** (Nazaruk 2022). _Strengths:_ preserves ephemeral content and supports reproducibility. _Limitations:_ privacy, consent and legal constraints; deletions cannot be recovered.

## 4. Gaps

- **Longitudinal cross-channel comparison.** Most studies cover one episode, a few months or a single channel set (three months in Gerard et al. 2025; one city channel in Bareikytė & Makhortykh 2024; one month in Solopova et al. 2023). Panels following the same official and grassroots channels over the whole war are rare, and cross-channel citation/amplification comparisons are only starting (Kyrychenko et al. 2025; Shah et al. 2024).
- **Community-chat reception.** Telegram groups are studied for participation and propagation (Paoletti et al. 2025; Hoseini et al. 2024), rarely as places where users discuss channel talking points. MNChat-style chats - user-to-user conversation around forwarded news - have little dedicated literature; pairing channel agendas with chat uptake, contestation or silence is the clear next step.
- **Reception beyond surveys.** The best evidence on belief in pro-Kremlin claims is from 2019 (Erlich & Garner 2021); there is no in-the-wild exposure evidence from wartime Telegram, and Western-fatigue messaging inside the channels promoting it remains unstudied.
- **Under-studied talking points.** Casualty claims, the grain and energy war, corruption narratives and "Ukraine as a proxy" framing have little peer-reviewed Telegram-specific analysis; Mariupol is mostly studied on Twitter (Tschirky & Makhortykh 2023).
- **Pro-Ukrainian and Ukrainian domestic discourse.** The Ukrainian side is mostly represented by official channels (Ptaszek et al. 2023; Ghasiya & Sasahara 2023); volunteer networks, grassroots messaging and internal critique are less studied.
- **Method and ethics.** Multilingual Russian/Ukrainian annotation, inter-annotator reliability, bot detection, treating forwards as influence, LLM-labelling validity, and standards for archiving deleted content remain open issues.
