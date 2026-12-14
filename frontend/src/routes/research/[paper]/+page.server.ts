import { error, redirect } from '@sveltejs/kit';
import { PAPER_REDIRECTS, PAPERS, paperBySlug } from '#lib/research.js';

/** Every paper gets a prerendered page, plus the merged papers' old slugs so their permanent redirects are prerendered too. */
export const entries = () => [
	...PAPERS.map((paper) => ({ paper: paper.slug })),
	...Object.keys(PAPER_REDIRECTS).map((paper) => ({ paper }))
];

export const load = ({ params }) => {
	if (params.paper in PAPER_REDIRECTS) redirect(308, `/research/${PAPER_REDIRECTS[params.paper]}`);
	const paper = paperBySlug(params.paper);
	if (!paper) error(404, 'No such paper');
	return { paper };
};
