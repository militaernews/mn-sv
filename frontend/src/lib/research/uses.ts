/** What the record can answer, each with a finding of the papers that shows it. */
import { m } from '../paraglide/messages.js';

export interface Use {
	id: string;
	name: () => string;
	text: () => string;
	/** The finding, by paper and title. */
	paper: string;
	finding: string;
}

export const TEXT_USES: readonly Use[] = [
	{
		id: 'citation',
		name: m.researchUseCitation,
		text: m.researchUseCitationText,
		paper: 'fakenews',
		finding: 'The citation graph is almost entirely within-camp'
	},
	{
		id: 'framing',
		name: m.researchUseFraming,
		text: m.researchUseFramingText,
		paper: 'framing',
		finding: 'Packaging differs more than punctuation'
	},
	{
		id: 'attention',
		name: m.researchUseAttention,
		text: m.researchUseAttentionText,
		paper: 'audience',
		finding: 'Reactions and forwards narrow it twice more'
	},
	{
		id: 'corrections',
		name: m.researchUseCorrections,
		text: m.researchUseCorrectionsText,
		paper: 'fakenews',
		finding: '538 edits, but 519 are one price ticker'
	},
	{
		id: 'training',
		name: m.researchUseTraining,
		text: m.researchUseTrainingText,
		paper: 'audience',
		finding: 'A datasheet, not a data dump'
	}
];

export const MEDIA_USES: readonly Use[] = [
	{
		id: 'origin',
		name: m.researchUseOrigin,
		text: m.researchUseOriginText,
		paper: 'fakenews',
		finding: 'The full index shows the same asymmetry'
	},
	{
		id: 'reuse',
		name: m.researchUseReuse,
		text: m.researchUseReuseText,
		paper: 'fakenews',
		finding: 'Why media provenance needs embeddings'
	},
	{
		id: 'duplicates',
		name: m.researchUseDuplicates,
		text: m.researchUseDuplicatesText,
		paper: 'fakenews',
		finding: 'Two hashes, two jobs, a linked origin'
	},
	{
		id: 'benchmark',
		name: m.researchUseBenchmark,
		text: m.researchUseBenchmarkText,
		paper: 'fakenews',
		finding: 'Two modalities in one vector space'
	}
];
