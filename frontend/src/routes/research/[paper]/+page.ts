import { error } from '@sveltejs/kit';
import { PAPERS, paperBySlug } from '#lib/research.js';

/** Every paper gets a prerendered page. */
export const entries = () => PAPERS.map((paper) => ({ paper: paper.slug }));

export const load = ({ params }) => {
	const paper = paperBySlug(params.paper);
	if (!paper) error(404, 'No such paper');
	return { paper };
};
