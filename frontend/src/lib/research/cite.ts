/** Citations of the papers, ready to paste. */
import type { Paper } from '../research.js';
import type { Finding } from './findings.js';
import type { Place } from './places.js';

export const CITE_FORMATS = ['text', 'bibtex', 'ris'] as const;
export type CiteFormat = (typeof CITE_FORMATS)[number];

const AUTHOR = 'MilitärNews Research';
const PUBLISHER = 'MilitärNews';
const MONTHS = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];

/** "December 2026" as numbers. */
function published(paper: Paper) {
	const [name, year] = paper.date.split(' ');
	return { year, name, month: MONTHS.indexOf(name) + 1 };
}

/** `seen` is the day the page was read, as an ISO date; the papers are updated in place. */
export function citePaper(paper: Paper, format: CiteFormat, url: string, seen: string): string {
	const { year, name, month } = published(paper);
	if (format === 'bibtex')
		return [
			`@techreport{militaernews${year}${paper.slug},`,
			`  author      = {{${AUTHOR}}},`,
			`  title       = {{${paper.title}}},`,
			`  type        = {${paper.kind}},`,
			`  institution = {${PUBLISHER}},`,
			`  year        = {${year}},`,
			`  month       = ${name.slice(0, 3).toLowerCase()},`,
			`  url         = {${url}},`,
			`  urldate     = {${seen}}`,
			'}'
		].join('\n');
	if (format === 'ris')
		return [
			'TY  - RPRT',
			`AU  - ${AUTHOR}`,
			`TI  - ${paper.title}`,
			`PB  - ${PUBLISHER}`,
			`PY  - ${year}`,
			`DA  - ${year}/${String(month).padStart(2, '0')}`,
			`UR  - ${url}`,
			`Y2  - ${seen.replaceAll('-', '/')}`,
			'ER  - '
		].join('\n');
	const day = `${Number(seen.slice(8))} ${MONTHS[Number(seen.slice(5, 7)) - 1]} ${seen.slice(0, 4)}`;
	return `${AUTHOR}. (${year}, ${name}). ${paper.title} [${paper.kind}]. ${PUBLISHER}. Retrieved ${day}, from ${url}`;
}

/** One finding with the place it stands in, for notes and drafts. */
export function citeFinding(finding: Finding, places: readonly Place[], url: string): string {
	const { year } = published(finding.paper);
	const where = places.map((place) => `${place.label} (p. ${place.page})`).join(', ');
	return [
		`${finding.title}. ${finding.text}`,
		'',
		`${AUTHOR} (${year}): ${finding.paper.title}${where ? `, ${where}` : ''}. ${url}`
	].join('\n');
}
