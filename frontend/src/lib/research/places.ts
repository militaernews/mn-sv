/** Where in the printed paper a finding stands.
 *
 *  The companion texts cite section numbers of an earlier typesetting; the papers have since
 *  gained sections, so those numbers point to the wrong place. The titles did not change. Each
 *  cited number is therefore read as a title, and the number and page come from the PDF itself. */
import type { PaperOutline, PaperSection } from '../server/content/pdfOutline.js';

export interface Place {
	/** "§12.1", "Figure 3", "Table 1". */
	label: string;
	/** Title of the section; figures and tables have none. */
	title?: string;
	page: number;
}

/** The sections as the companion counts them. Opening words are enough where a title grew. */
const CITED_SECTIONS: Record<string, readonly string[]> = {
	framing: [
		'Introduction',
		'Related work',
		'Data',
		'Method',
		'The corpus',
		'What is highlighted',
		'Style drift',
		'Audience I',
		'The markers under audit',
		'Audience II',
		'Do filed camps frame differently',
		'What the numbers support',
		'Threats to validity',
		'Ethics and reproducibility',
		'Conclusion'
	],
	fakenews: [
		'Introduction',
		'Background',
		'Mechanisms',
		'Casebook',
		'Seeding, spreading, harvesting',
		'Where the tools help',
		'Measuring “fakeness”',
		'Ethics, law and misuse',
		'Reproducibility',
		'Conclusion',
		'Introduction',
		'Background',
		'System architecture',
		'Ingestion',
		'The vector index',
		'The search experience',
		'Interfaces, administration and deployment',
		'Limitations, privacy and ethics',
		'Conclusion',
		'Can a score judge the channel'
	],
	audience: [
		'Introduction',
		'Data and method',
		'How much of the audience shows up',
		'Zombie audiences',
		'The participation funnel',
		'MNChat and the 90/9/1 rule',
		'The catalogue is also a claimed number',
		'The structural blind spots',
		'Operational reliability',
		'What the claimed numbers cannot show',
		'Conclusion',
		'Introduction',
		'Background',
		'System overview',
		'Data acquisition',
		'The data model',
		'Metrics and signals',
		'Interfaces',
		'Reliability and data quality',
		'Deployment, privacy and ethics',
		'Conclusion'
	],
	retrieval: [
		'Introduction',
		'Corpus and index',
		'Evaluation design',
		'Results',
		'Where the failures live',
		'What this evaluation cannot show',
		'The production retriever',
		'Conclusion',
		'Introduction',
		'Background',
		'The MNChat clients',
		'Persona mode',
		'The knowledge base',
		'Retrieval-augmented answering',
		'The persona exam',
		'Model ranking',
		'Security, limits and operations',
		'Conclusion'
	]
};

/** Subsections that moved within their section; all others kept their place in it. */
const CITED_SUBSECTIONS: Record<string, Record<string, string>> = {
	fakenews: { '18.2': 'Privacy and ethics', '20.4': 'What would make it a measurement' },
	audience: { '19.1': 'A datasheet for the corpus' }
};

const starts = (section: PaperSection, title: string) =>
	section.title.toLowerCase().startsWith(title.toLowerCase());

const parentOf = (number: string) => number.slice(0, number.lastIndexOf('.'));

/** The sections of today's PDF by the number the companion cites them with. */
export function citedSections(slug: string, outline: PaperOutline): Map<string, PaperSection> {
	const result = new Map<string, PaperSection>();
	const top = outline.sections.filter((section) => !section.number.includes('.'));
	let from = 0;
	(CITED_SECTIONS[slug] ?? []).forEach((title, index) => {
		// Two halves of a paper can both have an "Introduction": go on where the last one ended.
		const at = top.findIndex((section, i) => i >= from && starts(section, title));
		if (at < 0) return;
		from = at + 1;
		const cited = String(index + 1);
		result.set(cited, top[at]);
		for (const child of outline.sections)
			if (parentOf(child.number) === top[at].number)
				result.set(cited + child.number.slice(top[at].number.length), child);
	});
	for (const [cited, title] of Object.entries(CITED_SUBSECTIONS[slug] ?? {})) {
		const parent = result.get(parentOf(cited));
		const moved = outline.sections.find(
			(section) => parentOf(section.number) === parent?.number && starts(section, title)
		);
		if (moved) result.set(cited, moved);
	}
	return result;
}

/** What a source line such as "§8.1 · Table 1" points to, in the order it names them. */
export function placesOf(
	source: string,
	sections: ReadonlyMap<string, PaperSection>,
	outline: PaperOutline
): Place[] {
	const places: Place[] = [];
	const add = (place: Place) => {
		if (!places.some((other) => other.label === place.label)) places.push(place);
	};
	// "(counts from §2.3)" is a remark, not the place.
	const cited = source.replace(/\([^)]*\)/g, '');
	for (const [, number] of cited.matchAll(/§(\d+(?:\.\d+)*)/g)) {
		const section = sections.get(number);
		if (section) add({ label: `§${section.number}`, title: section.title, page: section.page });
	}
	const numbered = [
		['Figure', outline.figures],
		['Table', outline.tables],
		['Listing', outline.listings]
	] as const;
	for (const [kind, pages] of numbered)
		for (const [, list] of cited.matchAll(
			new RegExp(`${kind}s?\\s+((?:\\d+(?:\\s+and\\s+)?)+)`, 'g')
		))
			for (const [number] of list.matchAll(/\d+/g)) {
				const page = pages[Number(number) - 1];
				if (page) add({ label: `${kind} ${number}`, page });
			}
	return places;
}

/** A finding is best opened where its figure or table is printed, else where its section starts. */
export const bestPage = (places: readonly Place[]): number | undefined =>
	(places.find((place) => !place.title) ?? places.at(-1))?.page;

/** The PDF opened at a page. Viewers that do not know the parameter show the first one. */
export const pdfAt = (file: string, page?: number) =>
	`/research/${file}${page ? `#page=${page}` : ''}`;
