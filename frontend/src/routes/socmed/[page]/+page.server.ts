import { error } from '@sveltejs/kit';
import { allTools } from '#lib/socmed/search.js';
import { isGone } from '#lib/socmed/state.js';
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
		/** The other pages that still have something to offer. */
		others: TOOLKIT.filter(
			(item) => item !== page && allTools([item]).some(({ tool }) => !isGone(tool))
		).map(({ id, title }) => ({ id, title }))
	};
};
