import { redirect } from '@sveltejs/kit';
import { readAccess } from '#lib/server/access.js';

const PROTECTED = ['/geo', '/viz', '/charts', '/newsmix'];

export const handle = async ({
	event,
	resolve
}: {
	event: { url: URL; cookies: any };
	resolve: (event: any) => Promise<Response>;
}) => {
	const path = event.url.pathname;
	if (path.includes('/api/')) return resolve(event);
	if (PROTECTED.some((base) => path === base || path.startsWith(`${base}/`))) {
		if (!readAccess(event.cookies)) {
			const next = encodeURIComponent(path);
			redirect(302, `/login?next=${next}`);
		}
	}
	return resolve(event);
};
