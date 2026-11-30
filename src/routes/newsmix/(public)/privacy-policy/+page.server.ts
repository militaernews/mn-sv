import { redirect } from '@sveltejs/kit';

export const prerender = false;

/** Old Newsmix copy now lives on the shared site. */
export const load = () => {
	redirect(302, '/legal/privacy');
};
