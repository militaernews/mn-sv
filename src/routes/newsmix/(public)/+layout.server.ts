// @ts-nocheck - migrated from the standalone Newsmix app.
import { redirect } from '@sveltejs/kit';

export const load = ({ locals, url }) => {
	const mock = process.env.MOCK_MODE === 'true';
	// Redirect authenticated users away from signin/signup
	if (locals.user && (url.pathname === '/signin' || url.pathname === '/signup')) {
		throw redirect(302, '/newsmix/');
	}
	return { mock };
};
