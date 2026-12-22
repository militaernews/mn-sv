import { m } from './paraglide/messages.js';

/** The four legal documents, in the order they are linked from About. */
export const LEGAL_SLUGS = ['imprint', 'privacy', 'terms', 'withdrawal'] as const;
export type LegalSlug = (typeof LEGAL_SLUGS)[number];

/** Titles and summaries are looked up while rendering, so they follow the language. */
export const LEGAL_TITLE: Record<LegalSlug, () => string> = {
	imprint: m.legalImprint,
	privacy: m.legalPrivacy,
	terms: m.legalTerms,
	withdrawal: m.legalWithdrawal
};

/** One-line summary of each document. */
export const LEGAL_SUMMARY: Record<LegalSlug, () => string> = {
	imprint: m.legalImprintSummary,
	privacy: m.legalPrivacySummary,
	terms: m.legalTermsSummary,
	withdrawal: m.legalWithdrawalSummary
};

export const LEGAL_HREF = (slug: LegalSlug) => `/legal/${slug}`;

/** One part of a document, from heading to heading. */
export interface LegalSection {
	/** The same in both languages, so a link keeps its place when the language changes. */
	id: string;
	title: string;
	html: string;
	/** Without markup, for the search. */
	text: string;
	/** Text to copy and fill in, where the section holds a form. */
	form?: string;
}

/** True while details of the operator are missing ("TODO: name"). A form has "TODO" too, but
 *  there it stands for what the reader fills in. */
export const isUnfinished = (sections: readonly LegalSection[]) =>
	sections.some(({ text }) => text.includes('TODO:'));
