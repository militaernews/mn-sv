/**
 * The bibliographies of the research papers, as printed, linked where they carry an address.
 * Extracted from the PDFs of the papers so the web edition cites exactly what they cite.
 */
export interface PaperReference {
	/** The citation as printed in the paper. */
	text: string;
	/** arXiv page or URL when the entry gives one. */
	href?: string;
}

export const PAPER_REFERENCES: Record<string, PaperReference[]> = {
	framing: [
		{
			text: 'R. M. Entman. Framing: Toward Clarification of a Fractured Paradigm. Journal of Communication 43(4), 51–58, 1993.'
		},
		{
			text: 'W. A. Gamson, A. Modigliani. Media Discourse and Public Opinion on Nuclear Power: A Constructionist Approach. American Journal of Sociology 95(1), 1–37, 1989.'
		},
		{
			text: 'D. A. Scheufele. Framing as a Theory of Media Effects. Journal of Communication 49(1), 103–122, 1999.'
		},
		{
			text: 'D. A. Scheufele, D. Tewksbury. Framing, Agenda Setting, and Priming: The Evolution of Three Media Effects Models. Journal of Communication 57(1), 9–20, 2007.'
		},
		{
			text: 'D. Chong, J. N. Druckman. Framing Theory. Annual Review of Political Science 10, 103–126, 2007.'
		},
		{
			text: 'S. Iyengar. Is Anyone Responsible? How Television Frames Political Issues. University of Chicago Press, 1991.'
		},
		{
			text: 'H. A. Semetko, P. M. Valkenburg. Framing European Politics: A Content Analysis of Press and Television News. Journal of Communication 50(2), 93–109, 2000.'
		},
		{
			text: 'J. Galtung, M. H. Ruge. The Structure of Foreign News. Journal of Peace Research 2(1), 64–91, 1965.'
		},
		{
			text: 'T. Harcup, D. O’Neill. What is News? News Values Revisited. Journalism Studies 18(12), 1470–1488, 2017.'
		},
		{
			text: 'J. Berger, K. L. Milkman. What Makes Online Content Viral? Journal of Marketing Research 49(2), 192–205, 2012.'
		},
		{
			text: 'W. J. Brady, J. A. Wills, J. T. Jost, J. A. Tucker, J. J. Van Bavel. Emotion Shapes the Diffusion of Moralized Content in Social Networks. PNAS 114(28), 7313–7318, 2017.'
		},
		{
			text: 'S. Stieglitz, L. Dang-Xuan. Emotions and Information Diffusion in Social Media – Sentiment of Microblogs and Sharing Behavior. Journal of Management Information Systems 29(4), 217–248, 2013.'
		},
		{
			text: 'S. Vosoughi, D. Roy, S. Aral. The Spread of True and False News Online. Science 359(6380), 1146–1151, 2018.'
		},
		{ text: 'D. M. J. Lazer et al. The Science of Fake News. Science 359(6380), 1094–1096, 2018.' },
		{
			text: 'G. Pennycook, D. G. Rand. The Psychology of Fake News. Trends in Cognitive Sciences 25(5), 388– 402, 2021.'
		},
		{
			text: 'X. Zhou, R. Zafarani. A Survey of Fake News: Fundamental Theories, Detection Methods and Opportunities. ACM SIGKDD Explorations 22(1), 2020.'
		},
		{
			text: 'A. Zubiaga, A. Aker, K. Bontcheva, M. Liakata, R. Procter. Detection and Resolution of Rumours in Social Media: A Survey. ACM Computing Surveys 51(2), 2018.'
		},
		{
			text: 'H. W. A. Hanley, Z. Durumeric. Partial Mobilization: Tracking Multilingual Information Flows Amongst Russian Media Outlets and Telegram. ICWSM, 2024.'
		},
		{
			text: 'A. Bawa, U. Kursuncu, D. Achilov, V. L. Shalin, N. Agarwal, E. Akbas. Telegram as a Battlefield: Kremlin-related Communications during the Russia–Ukraine Conflict. ICWSM, 2025.'
		},
		{
			text: 'L. Alvisi, S. Tardelli, M. Tesconi. Unraveling the Italian and English Telegram Conspiracy Spheres through Message Forwarding. arXiv:2404.18602, 2024.',
			href: 'https://arxiv.org/abs/2404.18602'
		},
		{
			text: 'L. Kalkbrenner, V. Solopova, S. Zeiler, R. Nickel, D. Kolossa. MisinfoTeleGraph: Network-driven Misinformation Detection for German Telegram Messages. arXiv:2506.22529, 2025.',
			href: 'https://arxiv.org/abs/2506.22529'
		},
		{
			text: 'Y. Golovchenko, M. Hartmann, R. Adler-Nissen. State, Media and Civil Society in the Information Warfare over Ukraine. International Affairs 94(5), 977–994, 2018.'
		},
		{
			text: 'S. C. Woolley, P. N. Howard (eds.). Computational Propaganda: Political Parties, Politicians, and Political Manipulation on Social Media. Oxford University Press, 2018.'
		},
		{
			text: 'C. Wardle, H. Derakhshan. Information Disorder: Toward an Interdisciplinary Framework for Research and Policy Making. Council of Europe, 2017.'
		},
		{
			text: 'K. Starbird. Examining the Alternative Media Ecosystem through the Production of Alternative Narratives of Mass Shooting Events on Twitter. ICWSM, 2017.'
		},
		{
			text: 'J. Grimmer, B. M. Stewart. Text as Data: The Promise and Pitfalls of Automatic Content Analysis Methods for Political Texts. Political Analysis 21(3), 267–297, 2013.'
		},
		{
			text: 'K. Krippendorff. Content Analysis: An Introduction to Its Methodology. 2nd ed., Sage, 2004.'
		},
		{
			text: 'E. B. Wilson. Probable Inference, the Law of Succession, and Statistical Inference. Journal of the American Statistical Association 22(158), 209–212, 1927.'
		},
		{
			text: 'B. Efron. Bootstrap Methods: Another Look at the Jackknife. Annals of Statistics 7(1), 1–26, 1979.'
		},
		{
			text: 'H. B. Mann, D. R. Whitney. On a Test of Whether One of Two Random Variables is Stochastically Larger than the Other. Annals of Mathematical Statistics 18(1), 50–60, 1947.'
		},
		{
			text: 'N. Cliff. Dominance Statistics: Ordinal Analyses to Answer Ordinal Questions. Psychological Bulletin 114(3), 494–509, 1993.'
		},
		{
			text: 'Y. Benjamini, Y. Hochberg. Controlling the False Discovery Rate: A Practical and Powerful Approach to Multiple Testing. Journal of the Royal Statistical Society B 57(1), 289–300, 1995.'
		},
		{ text: 'R. Koenker, G. Bassett. Regression Quantiles. Econometrica 46(1), 33–50, 1978.' },
		{
			text: 'M. Lin, H. C. Lucas, G. Shmueli. Research Commentary – Too Big to Fail: Large Samples and the p-Value Problem. Information Systems Research 24(4), 906–917, 2013.'
		},
		{
			text: 'T. van Mierlo. The 1% Rule in Four Digital Health Social Networks: An Observational Study. Journal of Medical Internet Research 16(2):e33, 2014.'
		},
		{
			text: 'F. Elwert, C. Winship. Endogenous Selection Bias: The Problem of Conditioning on a Collider Variable. Annual Review of Sociology 40, 31–53, 2014.'
		},
		{
			text: 'A. Franzke, A. Bechmann, M. Zimmer, C. Ess. Internet Research: Ethical Guidelines 3.0. Association of Internet Researchers, 2020.'
		},
		{
			text: 'd. Boyd, K. Crawford. Critical Questions for Big Data. Information, Communication & Society 15(5), 662–679, 2012.'
		},
		{
			text: 'B. Pang, L. Lee. Opinion Mining and Sentiment Analysis. Foundations and Trends in Information Retrieval 2(1–2), 1–135, 2008.'
		},
		{ text: 'B. Liu. Sentiment Analysis and Opinion Mining. Morgan & Claypool, 2012.' },
		{
			text: 'K. Schouten, F. Frasincar. Survey on Aspect-Level Sentiment Analysis. IEEE Transactions on Knowledge and Data Engineering 28(3), 813–830, 2016.'
		},
		{
			text: 'C. J. Hutto, E. Gilbert. VADER: A Parsimonious Rule-based Model for Sentiment Analysis of Social Media Text. ICWSM, 2014.'
		},
		{
			text: 'M. Thelwall, K. Buckley, G. Paltoglou, D. Cai, A. Kappas. Sentiment Strength Detection in Short Informal Text. Journal of the American Society for Information Science and Technology 61(12), 2544– 2558, 2010.'
		},
		{
			text: 'S. M. Mohammad, P. D. Turney. Crowdsourcing a Word–Emotion Association Lexicon. Computational Intelligence 29(3), 436–465, 2013.'
		},
		{
			text: 'R. Remus, U. Quasthoff, G. Heyer. SentiWS – a Publicly Available German-language Resource for Sentiment Analysis. LREC, 2010.'
		},
		{
			text: 'W. L. Hamilton, K. Clark, J. Leskovec, D. Jurafsky. Inducing Domain-Specific Sentiment Lexicons from Unlabeled Corpora. EMNLP, 2016.'
		}
	],
	fakenews: [
		{
			text: 'S. Vosoughi, D. Roy, S. Aral. The spread of true and false news online. Science 359(6380), 2018.'
		},
		{ text: 'D. M. J. Lazer et al. The science of fake news. Science 359(6380), 2018.' },
		{
			text: 'G. Pennycook, D. G. Rand. The psychology of fake news. Trends in Cognitive Sciences, 2021.'
		},
		{
			text: 'X. Zhou, R. Zafarani. A survey of fake news: fundamental theories, detection methods and opportunities. ACM SIGKDD Explorations, 2020.'
		},
		{
			text: 'A. Radford et al. Learning Transferable Visual Models From Natural Language Supervision. ICML, 2021.'
		},
		{
			text: 'L. Kalkbrenner, V. Solopova, S. Zeiler, R. Nickel, D. Kolossa. MisinfoTeleGraph: Network-driven Misinformation Detection for German Telegram Messages. arXiv:2506.22529, 2025.',
			href: 'https://arxiv.org/abs/2506.22529'
		},
		{
			text: 'A. Bawa, U. Kursuncu, D. Achilov, V. L. Shalin, N. Agarwal, E. Akbas. Telegram as a Battlefield: Kremlin-related Communications during the Russia-Ukraine Conflict. ICWSM, 2025. arXiv:2501.01884.',
			href: 'https://arxiv.org/abs/2501.01884'
		},
		{
			text: 'L. Alvisi, S. Tardelli, M. Tesconi. Unraveling the Italian and English Telegram Conspiracy Spheres through Message Forwarding. arXiv:2404.18602, 2024. Official channels by factuality score 59 scored channels, 25 posts sampled each Does the reliability score predict anything? MILITÄRNEWS score 2 score 3 score 4 score 5 % official Figure 6: Official-channel share by factuality grade. The score tracks institutional form far better than any measured behaviour.',
			href: 'https://arxiv.org/abs/2404.18602'
		},
		{
			text: 'Q. Nan, J. Cao, Y. Zhu, Y. Wang, J. Li. MDFEND: Multi-domain Fake News Detection. CIKM, 2021. arXiv:2201.00987.',
			href: 'https://arxiv.org/abs/2201.00987'
		},
		{
			text: 'Y. Dou, K. Shu, C. Xia, P. S. Yu, L. Sun. User Preference-aware Fake News Detection. SIGIR, 2021. arXiv:2104.12259.',
			href: 'https://arxiv.org/abs/2104.12259'
		},
		{
			text: 'P. Dell’Oglio, A. Bondielli, F. Marcelloni, L. C. Passaro. An Experimental Comparison of the Most Popular Approaches to Fake News Detection. Information Sciences, 2026. arXiv:2603.25501.',
			href: 'https://arxiv.org/abs/2603.25501'
		},
		{
			text: 'Q. Li, W. Zhou. Connecting the Dots Between Fact Verification and Fake News Detection. COLING, 2020. arXiv:2010.05202.',
			href: 'https://arxiv.org/abs/2010.05202'
		},
		{
			text: 'Y. Zhu, Y. Li, J. Wang, M. Gao, J. Wei. FaKnow: A Unified Library for Fake News Detection. arXiv:2401.16441, 2024.',
			href: 'https://arxiv.org/abs/2401.16441'
		},
		{
			text: 'D. Moreira et al. Image Provenance Analysis at Scale. arXiv:1801.06510, 2018.',
			href: 'https://arxiv.org/abs/1801.06510'
		},
		{
			text: 'C. Lin, Y. Chen, J. Chen, Y. Lu, Y. Peng, C. Shen. From Verification to Amplification: Auditing Reverse Image Search as Algorithmic Gatekeeping in Visual Misinformation Fact-checking. arXiv:2603.09130, 2026.',
			href: 'https://arxiv.org/abs/2603.09130'
		},
		{ text: 'D. J. Daley, D. G. Kendall. Epidemics and Rumours. Nature 204, 1118, 1964.' },
		{
			text: 'Y. Moreno, M. Nekovee, A. F. Pacheco. Dynamics of Rumor Spreading in Complex Networks. Physical Review E 69, 066130, 2004.'
		},
		{
			text: 'D. Shah, T. Zaman. Rumors in a Network: Who’s the Culprit? IEEE Transactions on Signal Processing 59(8), 2011.'
		},
		{
			text: 'P. C. Pinto, P. Thiran, M. Vetterli. Locating the Source of Diffusion in Large-Scale Networks. Physical Review Letters 109, 068702, 2012.'
		},
		{
			text: 'S. Goel, A. Anderson, J. Hofman, D. J. Watts. The Structural Virality of Online Diffusion. Management Science 62(1), 2016.'
		},
		{
			text: 'A. Zubiaga, A. Aker, K. Bontcheva, M. Liakata, R. Procter. Detection and Resolution of Rumours in Social Media: A Survey. ACM Computing Surveys 51(2), 2018. arXiv:1704.00656.',
			href: 'https://arxiv.org/abs/1704.00656'
		},
		{
			text: 'C. Shao, G. L. Ciampaglia, A. Flammini, F. Menczer. Hoaxy: A Platform for Tracking Online Misinformation. WWW Companion, 2016. arXiv:1603.01511.',
			href: 'https://arxiv.org/abs/1603.01511'
		},
		{
			text: 'C. Wardle, H. Derakhshan. Information Disorder: Toward an Interdisciplinary Framework for Research and Policy Making. Council of Europe, 2017.'
		},
		{
			text: 'Y. Golovchenko, M. Hartmann, R. Adler-Nissen. State, Media and Civil Society in the Information Warfare over Ukraine. International Affairs 94(5), 977–994, 2018.'
		},
		{
			text: 'H. W. A. Hanley, Z. Durumeric. Partial Mobilization: Tracking Multilingual Information Flows Amongst Russian Media Outlets and Telegram. ICWSM, 2024.'
		},
		{
			text: 'S. C. Woolley, P. N. Howard (eds.). Computational Propaganda. Oxford University Press, 2018.'
		},
		{
			text: 'R. Rogers. Deplatforming: Following Extreme Internet Celebrities to Telegram and Alternative Social Media. European Journal of Communication 35(3), 213–229, 2020.'
		},
		{
			text: 'A. Urman, S. Katz. What They Do in the Shadows: Examining the Far-Right Networks on Telegram. Information, Communication & Society 25(7), 904–923, 2022.'
		},
		{
			text: 'B. Nyhan, J. Reifler. When Corrections Fail: The Persistence of Political Misperceptions. Political Behavior 32(2), 303–330, 2010.'
		},
		{
			text: 'S. Lewandowsky, U. K. H. Ecker, C. M. Seifert, N. Schwarz, J. Cook. Misinformation and Its Correction. Psychological Science in the Public Interest 13(3), 106–131, 2012.'
		},
		{
			text: 'N. Walter, R. Tukachinsky. A Meta-Analytic Examination of the Continued Influence of Misinformation in the Face of Correction. Communication Research 47(2), 155–177, 2020.'
		},
		{
			text: 'H. Farid. Image Forgery Detection. IEEE Signal Processing Magazine 26(2), 16–25, 2009.'
		},
		{
			text: 'C. Zauner. Implementation and Benchmarking of Perceptual Image Hash Functions. Master’s thesis, University of Applied Sciences Hagenberg, 2010.'
		},
		{
			text: 'J. Grimmer, B. M. Stewart. Text as Data: The Promise and Pitfalls of Automatic Content Analysis Methods for Political Texts. Political Analysis 21(3), 267–297, 2013.'
		},
		{
			text: 'K. Krippendorff. Content Analysis: An Introduction to Its Methodology. 2nd ed., Sage, 2004.'
		},
		{
			text: 'P. Törnberg. Echo Chambers and Viral Misinformation: Modeling Fake News as Complex Contagion. PLoS ONE 13(9):e0203958, 2018.'
		},
		{
			text: 'M. Del Vicario et al. The Spreading of Misinformation Online. PNAS 113(3), 554–559, 2016.'
		},
		{
			text: 'M. Cinelli, G. De Francisci Morales, A. Galeazzi, W. Quattrociocchi, M. Starnini. The Echo Chamber Effect on Social Media. PNAS 118(9), 2021.'
		},
		{
			text: 'E. Bakshy, S. Messing, L. A. Adamic. Exposure to Ideologically Diverse News and Opinion on Facebook. Science 348(6239), 1130–1132, 2015.'
		},
		{
			text: 'N. Grinberg, K. Joseph, L. Friedland, B. Swire-Thompson, D. Lazer. Fake News on Twitter during the 2016 U.S. Presidential Election. Science 363(6425), 374–378, 2019.'
		},
		{
			text: 'A. Guess, J. Nagler, J. Tucker. Less Than You Think: Prevalence and Predictors of Fake News Dissemination on Facebook. Science Advances 5(1), 2019.'
		},
		{
			text: 'H. Allcott, M. Gentzkow. Social Media and Fake News in the 2016 Election. Journal of Economic Perspectives 31(2), 211–236, 2017.'
		},
		{
			text: 'G. Pennycook, J. McPhetres, Y. Zhang, J. G. Lu, D. G. Rand. Fighting COVID-19 Misinformation on Social Media: Experimental Evidence for a Scalable Accuracy-Nudge Intervention. Psychological Science 31(7), 770–780, 2020.'
		},
		{
			text: 'Qdrant vector database documentation. https://qdrant.tech.',
			href: 'https://qdrant.tech'
		},
		{ text: 'Telegram Messenger. https://telegram.org.', href: 'https://telegram.org' },
		{
			text: 'A. Black, T. Bui, S. Jenni, Z. Zhang, V. Swaminathan, J. Collomosse. SImProv: Scalable Image Provenance Framework for Robust Content Attribution. arXiv:2206.14245, 2022.',
			href: 'https://arxiv.org/abs/2206.14245'
		},
		{
			text: 'K. Zhang, C. Kong, S. Wang, A. Rocha, H. Li. Image Provenance Analysis via Graph Encoding with Vision Transformer. arXiv:2408.14170, 2024.',
			href: 'https://arxiv.org/abs/2408.14170'
		},
		{
			text: 'J. Lai, L. Zhang, C. Tang, P. Sun. Efficient and Accurate Image Provenance Analysis: A Scalable Pipeline for Large-scale Images. arXiv:2506.23707, 2025.',
			href: 'https://arxiv.org/abs/2506.23707'
		},
		{
			text: 'S. M. Jones, D. Oyen. Abstract Images Have Different Levels of Retrievability Per Reverse Image Search Engine. ECCV DIRA Workshop, 2022. arXiv:2211.02115.',
			href: 'https://arxiv.org/abs/2211.02115'
		},
		{
			text: 'M. Awan, J. Collomosse. Soft Redaction of Image Provenance via Zero-Knowledge Proofs. ECCV PFATCV Workshop, 2026. arXiv:2608.07063.',
			href: 'https://arxiv.org/abs/2608.07063'
		},
		{
			text: 'W. Theisen, M. Yankoski, K. Hook, E. Verdeja, W. Scheirer, T. Weninger. An Avalanche of Images on Telegram Preceded Russia’s Full-Scale Invasion of Ukraine. arXiv:2402.14947, 2024.',
			href: 'https://arxiv.org/abs/2402.14947'
		},
		{
			text: 'C. Schuhmann et al. LAION-5B: An Open Large-Scale Dataset for Training Next Generation Image-Text Models. NeurIPS, 2022. arXiv:2210.08402.',
			href: 'https://arxiv.org/abs/2210.08402'
		},
		{
			text: 'M. Cherti, R. Beaumont, R. Wightman, M. Wortsman, G. Ilharco, C. Gordon, C. Schuhmann, L. Schmidt, J. Jitsev. Reproducible Scaling Laws for Contrastive Language-Image Learning. CVPR, 2023. arXiv:2212.07143.',
			href: 'https://arxiv.org/abs/2212.07143'
		},
		{
			text: 'R. Zhang, P. Isola, A. A. Efros, E. Shechtman, O. Wang. The Unreasonable Effectiveness of Deep Features as a Perceptual Metric. CVPR, 2018. arXiv:1801.03924.',
			href: 'https://arxiv.org/abs/1801.03924'
		},
		{
			text: 'K. Lee, D. Ippolito, A. Nystrom, C. Zhang, D. Eck, C. Callison-Burch, N. Carlini. Deduplicating Training Data Makes Language Models Better. ACL, 2022. arXiv:2107.06499.',
			href: 'https://arxiv.org/abs/2107.06499'
		}
	],
	audience: [
		{
			text: 'Lazer, D., Kennedy, R., King, G. & Vespignani, A. (2014). The parable of Google Flu: Traps in big data analysis. Science, 343(6176), 1203–1205.'
		},
		{
			text: 'Ruths, D. & Pfeffer, J. (2014). Social media for large studies of behavior. Annual Review of Sociology, 40, 47–66.'
		},
		{
			text: 'Nielsen, J. (2006). Participation inequality: The 90-9-1 rule for social features. Nielsen Norman Group, 8 October 2006.'
		},
		{
			text: 'L. Kalkbrenner, V. Solopova, S. Zeiler, R. Nickel, D. Kolossa. MisinfoTeleGraph: Network-driven Misinformation Detection for German Telegram Messages. arXiv:2506.22529, 2025.',
			href: 'https://arxiv.org/abs/2506.22529'
		},
		{
			text: 'A. Bawa, U. Kursuncu, D. Achilov, V. L. Shalin, N. Agarwal, E. Akbas. Telegram as a Battlefield: Kremlin-related Communications during the Russia-Ukraine Conflict. ICWSM, 2025. arXiv:2501.01884.',
			href: 'https://arxiv.org/abs/2501.01884'
		},
		{
			text: 'M. Júnior, P. Melo, D. Kansaon, V. Mafra, K. Sá, F. Benevenuto. Telegram Monitor: Monitoring Brazilian Political Groups and Channels on Telegram. TheWebConf, 2022. arXiv:2202.04737.',
			href: 'https://arxiv.org/abs/2202.04737'
		},
		{
			text: 'J. Sosa, S. Sharoff. Multimodal Pipeline for Collection of Misinformation Data from Telegram. LREC, 2022. arXiv:2204.12690.',
			href: 'https://arxiv.org/abs/2204.12690'
		},
		{
			text: 'H. W. A. Hanley, Z. Durumeric. Partial Mobilization: Tracking Multilingual Information Flows Amongst Russian Media Outlets and Telegram. ICWSM, 2024. arXiv:2301.10856.',
			href: 'https://arxiv.org/abs/2301.10856'
		},
		{
			text: 'P. Gerard, S. Volkova, L. Penafiel, K. Lerman, T. Weninger. Modeling Information Narrative Detection and Evolution on Telegram during the Russia-Ukraine War. ICWSM, 2025. arXiv:2409.07684.',
			href: 'https://arxiv.org/abs/2409.07684'
		},
		{
			text: 'L. Alvisi, S. Tardelli, M. Tesconi. Unraveling the Italian and English Telegram Conspiracy Spheres through Message Forwarding. arXiv:2404.18602, 2024.',
			href: 'https://arxiv.org/abs/2404.18602'
		},
		{
			text: 'D. Shah, H. Ranka, L. H. X. Ng, S. Mehta. Bridging Nodes and Narrative Flows: Identifying Intervention Targets for Disinformation on Telegram. arXiv:2411.05922, 2024.',
			href: 'https://arxiv.org/abs/2411.05922'
		},
		{
			text: 'A. Franzke, A. Bechmann, M. Zimmer, C. Ess. Internet Research: Ethical Guidelines 3.0. Association of Internet Researchers, 2020.'
		},
		{
			text: 'C. Shao, G. L. Ciampaglia, A. Flammini, F. Menczer. Hoaxy: A Platform for Tracking Online Misinformation. WWW Companion, 2016. arXiv:1603.01511.',
			href: 'https://arxiv.org/abs/1603.01511'
		},
		{ text: 'Telegram Messenger. https://telegram.org.', href: 'https://telegram.org' },
		{
			text: 'PostgreSQL documentation. https://www.postgresql.org/docs.',
			href: 'https://www.postgresql.org/docs'
		},
		{
			text: 'T. Gebru, J. Morgenstern, B. Vecchione, J. W. Vaughan, H. Wallach, H. Daumé III, K. Crawford. Datasheets for Datasets. Communications of the ACM 64(12), 86–92, 2021.'
		},
		{
			text: 'E. M. Bender, B. Friedman. Data Statements for Natural Language Processing. Transactions of the ACL 6, 587–604, 2018.'
		},
		{
			text: 'D. Freelon. Computational Research in the Post-API Age. Political Communication 35(4), 665–668, 2018.'
		},
		{
			text: 'A. Bruns. After the “APIcalypse”: Social Media Platforms and Their Fight against Critical Scholarly Research. Information, Communication & Society 22(11), 1544–1566, 2019.'
		},
		{
			text: 'D. Ruths, J. Pfeffer. Social Media for Large Studies of Behavior. Science 346(6213), 1063–1064, 2014.'
		},
		{
			text: 'Z. Tufekci. Big Questions for Social Media Big Data: Representativeness, Validity and Other Methodological Pitfalls. ICWSM, 2014.'
		},
		{
			text: 'R. Rogers. Deplatforming: Following Extreme Internet Celebrities to Telegram and Alternative Social Media. European Journal of Communication 35(3), 213–229, 2020.'
		},
		{
			text: 'A. Urman, S. Katz. What They Do in the Shadows: Examining the Far-Right Networks on Telegram. Information, Communication & Society 25(7), 904–923, 2022.'
		},
		{
			text: 'Y. Golovchenko, M. Hartmann, R. Adler-Nissen. State, Media and Civil Society in the Information Warfare over Ukraine. International Affairs 94(5), 977–994, 2018.'
		}
	],
	retrieval: [
		{
			text: 'Robertson, S. & Zaragoza, H. (2009). The probabilistic relevance framework: BM25 and beyond. Foundations and Trends in Information Retrieval, 3(4), 333–389.'
		},
		{
			text: 'Salton, G. & Buckley, C. (1988). Term-weighting approaches in automatic text retrieval. Information Processing & Management, 24(5), 513–523.'
		},
		{
			text: 'Lewis, P., Perez, E., Piktus, A., et al. (2020). Retrieval-augmented generation for knowledgeintensive NLP tasks. Advances in Neural Information Processing Systems, 33.'
		},
		{
			text: 'Karpukhin, V., O ‘guz, B., Min, S., et al. (2020). Dense passage retrieval for open-domain question answering. In Proceedings of EMNLP 2020.'
		},
		{
			text: 'P. Lewis et al. Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks. NeurIPS, 2020.'
		},
		{
			text: 'Qdrant vector database documentation. https://qdrant.tech.',
			href: 'https://qdrant.tech'
		},
		{ text: 'OpenRouter API documentation. https://openrouter.ai.', href: 'https://openrouter.ai' },
		{ text: 'Ollama local model runner. https://ollama.com.', href: 'https://ollama.com' },
		{ text: 'Telegram Messenger. https://telegram.org.', href: 'https://telegram.org' },
		{
			text: 'Z. Jiang et al. Active Retrieval Augmented Generation. EMNLP, 2023. arXiv:2305.06983.',
			href: 'https://arxiv.org/abs/2305.06983'
		},
		{
			text: 'S.-Q. Yan, J.-C. Gu, Y. Zhu, Z.-H. Ling. Corrective Retrieval Augmented Generation. arXiv:2401.15884, 2024.',
			href: 'https://arxiv.org/abs/2401.15884'
		},
		{
			text: 'W. Su et al. Parametric Retrieval Augmented Generation. arXiv:2501.15915, 2025.',
			href: 'https://arxiv.org/abs/2501.15915'
		},
		{
			text: 'I. Levy, S. Shlomov, L. Choshen. Retrieval Augmented Generation Compositionality. arXiv:2610.29722, 2026.',
			href: 'https://arxiv.org/abs/2610.29722'
		},
		{
			text: 'Y. A. Malkov, D. A. Yashunin. Efficient and Robust Approximate Nearest Neighbor Search Using Hierarchical Navigable Small World Graphs. IEEE TPAMI, 2020. arXiv:1603.09320.',
			href: 'https://arxiv.org/abs/1603.09320'
		},
		{
			text: 'J. Johnson, M. Douze, H. Jégou. Billion-scale Similarity Search with GPUs. IEEE Transactions on Big Data, 2019. arXiv:1702.08734.',
			href: 'https://arxiv.org/abs/1702.08734'
		},
		{
			text: 'V. Karpukhin et al. Dense Passage Retrieval for Open-Domain Question Answering. EMNLP, 2020. arXiv:2004.04906.',
			href: 'https://arxiv.org/abs/2004.04906'
		},
		{
			text: 'O. Khattab, M. Zaharia. ColBERT: Efficient and Effective Passage Search via Contextualized Late Interaction over BERT. SIGIR, 2020. arXiv:2004.12832.',
			href: 'https://arxiv.org/abs/2004.12832'
		},
		{
			text: 'N. F. Liu, K. Lin, J. Hewitt, A. Paranjape, M. Bevilacqua, F. Petroni, P. Liang. Lost in the Middle: How Language Models Use Long Contexts. TACL, 2024. arXiv:2307.03172.',
			href: 'https://arxiv.org/abs/2307.03172'
		},
		{
			text: 'K. Greshake, S. Abdelnabi, S. Mishra, C. Endres, T. Holz, M. Fritz. Not What You’ve Signed Up For: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection. AISec, 2023. arXiv:2302.12173.',
			href: 'https://arxiv.org/abs/2302.12173'
		},
		{ text: 'D. Küçük, F. Can. Stance Detection: A Survey. ACM Computing Surveys 53(1), 2020.' },
		{
			text: 'Pyrogram MTProto client for Python. https://pyrogram.org.',
			href: 'https://pyrogram.org'
		},
		{
			text: 'python-telegram-bot. https://python-telegram-bot.org.',
			href: 'https://python-telegram-bot.org'
		},
		{
			text: 'Z. Ji et al. Survey of Hallucination in Natural Language Generation. ACM Computing Surveys 55(12), 2023.'
		},
		{
			text: 'J. Maynez, S. Narayan, B. Bohnet, R. McDonald. On Faithfulness and Factuality in Abstractive Summarization. ACL, 2020.'
		},
		{
			text: 'L. Zheng et al. Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena. NeurIPS, 2023.'
		}
	]
};

/** The reference list of one paper, or an empty list. */
export const paperReferences = (slug: string): PaperReference[] => PAPER_REFERENCES[slug] ?? [];
