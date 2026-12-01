import { error, redirect } from '@sveltejs/kit';
import { DOC_REDIRECTS, docHref } from '#lib/docsMeta.js';
import { docNav, loadDocs } from '#lib/server/content/docs.js';

/** Every page, plus the old handbook slugs so their permanent redirects are prerendered too. */
export const entries = () => [
	...docNav().map((doc) => ({ slug: doc.slug })),
	...Object.keys(DOC_REDIRECTS).map((slug) => ({ slug }))
];

export const load = ({ params }) => {
	if (params.slug in DOC_REDIRECTS) redirect(308, docHref(DOC_REDIRECTS[params.slug]));
	const docs = loadDocs(params.slug);
	if (!docs) error(404, 'This page is not in the docs.');
	return { docs, nav: docNav() };
};
