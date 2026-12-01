import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { readSession } from '#lib/server/auth/auth.js';
import { logError } from '#lib/server/core/errorLog.js';
import {
	createFwdLink,
	deleteFwdLink,
	getFwdStats,
	listFwdLinks,
	type FwdLink
} from '#lib/server/data/dataApi.js';
import { defaultTitle, normalizeTarget } from '#lib/fwd/links.js';

// Paid app: access is checked per request, never baked into a static build.
export const prerender = false;

function authorOf(cookies: Parameters<typeof readSession>[0]): string {
	const session = readSession(cookies);
	return session?.email?.trim().toLowerCase() || session?.sub || '';
}

/** Public short-link prefix. The gateway serves /s/<id> on one URL. */
const shortBase = () =>
	(process.env.FWD_BASE_URL || 'https://militaernews.vercel.app/s').replace(/\/$/, '');

const withShort = (link: FwdLink) => ({ ...link, short: `${shortBase()}/${link.id}` });

export const load: PageServerLoad = async ({ cookies, locals }) => {
	const author = authorOf(cookies);
	// Both calls go to the data API. They are streamed so the page (and the form to
	// create a link) shows at once; the list and the statistics fill in when ready.
	return {
		author,
		links: listFwdLinks(author).then((links) => links.map(withShort)),
		stats: getFwdStats(),
		requestId: locals.requestId
	};
};

export const actions: Actions = {
	create: async ({ request, cookies, locals }) => {
		const author = authorOf(cookies);
		const form = await request.formData();
		const rawTarget = String(form.get('target') ?? '').trim();
		const rawTitle = String(form.get('title') ?? '').trim();
		const target = normalizeTarget(rawTarget);
		if (!target) {
			return fail(400, { error: 'fwdInvalidUrl' as const, target: rawTarget, title: rawTitle });
		}
		if (!author)
			return fail(401, { error: 'fwdError' as const, target: rawTarget, title: rawTitle });
		const title = rawTitle.slice(0, 200) || defaultTitle(target);
		try {
			const link = await createFwdLink(author, target, title);
			return { created: withShort(link) };
		} catch (err) {
			logError('fwd create', err, { requestId: locals.requestId });
			return fail(500, { error: 'fwdError' as const, target: rawTarget, title: rawTitle });
		}
	},
	delete: async ({ request, cookies, locals }) => {
		const author = authorOf(cookies);
		const id = Number((await request.formData()).get('id'));
		if (!Number.isInteger(id) || id <= 0) return fail(400, { error: 'fwdError' as const });
		// The data API deletes by id alone, so only let people delete their own links.
		const own = await listFwdLinks(author);
		if (!author || !own.some((link) => link.id === id)) {
			return fail(403, { error: 'fwdNotYours' as const });
		}
		try {
			await deleteFwdLink(id);
			return { deleted: id };
		} catch (err) {
			logError('fwd delete', err, { requestId: locals.requestId });
			return fail(500, { error: 'fwdError' as const });
		}
	}
};
