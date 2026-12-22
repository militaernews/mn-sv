import { error } from '@sveltejs/kit';
import { LEGAL_SLUGS } from '#lib/legal.js';
import { loadLegal } from '#lib/server/content/legal.js';

export const entries = () => LEGAL_SLUGS.map((slug) => ({ slug }));

export const load = ({ params }) => {
	const slug = LEGAL_SLUGS.find((known) => known === params.slug);
	const docs = slug && loadLegal(slug);
	if (!docs) error(404, 'This legal page does not exist.');
	return { slug, docs };
};
