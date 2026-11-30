import { error } from '@sveltejs/kit';
import { TOOLKIT } from '#lib/apps/socmed/toolkit.js';

export const prerender = false;

export const load = ({ params }) => {
	const page = TOOLKIT.find((item) => item.id.toLowerCase() === params.page.toLowerCase());
	if (!page) throw error(404, 'Toolkit page not found');
	return { page };
};
