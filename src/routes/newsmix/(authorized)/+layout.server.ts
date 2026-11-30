import { redirect } from '@sveltejs/kit';

export const load = ({ locals, url }) => {
	if (!locals.user || !locals.session) {
		throw redirect(302, `/login?next=${encodeURIComponent(url.pathname)}`);
	}

	return {
		user: locals.user,
		session: locals.session
	};
};
