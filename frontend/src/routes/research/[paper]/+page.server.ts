import { error, redirect } from '@sveltejs/kit';
import { PAPER_REDIRECTS, PAPERS, paperBySlug } from '#lib/research.js';
import { readOutline } from '#lib/server/content/pdfOutline.js';

/** Every paper gets a prerendered page, plus the merged papers' old slugs so their permanent redirects are prerendered too. */
export const entries = () => [
	...PAPERS.map((paper) => ({ paper: paper.slug })),
	...Object.keys(PAPER_REDIRECTS).map((paper) => ({ paper }))
];

export const load = async ({ params, fetch }) => {
	if (params.paper in PAPER_REDIRECTS) redirect(308, `/research/${PAPER_REDIRECTS[params.paper]}`);
	const paper = paperBySlug(params.paper);
	if (!paper) error(404, 'No such paper');
	// The page is prerendered, so the PDF is read once per build and the sections and pages the
	// findings point to are always those of the file that is published with it.
	const pdf = await fetch(`/research/${paper.file}`);
	return { paper, outline: readOutline(new Uint8Array(await pdf.arrayBuffer())) };
};
