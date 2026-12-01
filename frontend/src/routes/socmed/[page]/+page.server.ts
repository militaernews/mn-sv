import { error } from '@sveltejs/kit';
import { TOOLKIT } from '#lib/socmed/toolkit.js';
import type { PageServerLoad } from './$types';

// Auth-gated: the server load makes client navigations pass the access check too.
export const prerender = false;

export const load: PageServerLoad = ({ params }) => {
	const id = params.page.toLowerCase();
	const page = TOOLKIT.find((item) => item.id.toLowerCase() === id);
	if (!page) error(404, 'Toolkit page not found');
	return {
		page,
		others: TOOLKIT.filter((item) => item !== page && item.sections.length > 0).map(
			({ id, title, platform }) => ({ id, title, platform, intro: '', sections: [] })
		)
	};
};
