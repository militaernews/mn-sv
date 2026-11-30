import { error } from '@sveltejs/kit';
import { DOCS } from '#lib/docs.js';
import { loadDocs } from '#lib/server/content/docs.js';

export const entries = () =>
	DOCS.filter((doc) => doc.slug !== 'index').map((doc) => ({ slug: doc.slug }));

export const load = ({ params }) => {
	const docs = params.slug === 'index' ? undefined : loadDocs(params.slug);
	if (!docs) error(404, 'This page is not in the handbook.');
	return { docs };
};
