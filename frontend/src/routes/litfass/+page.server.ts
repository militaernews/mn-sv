import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { readAccess } from '#lib/server/auth/access.js';
import { readSession } from '#lib/server/auth/auth.js';
import { hasRight, requireRight } from '#lib/server/auth/viewer.js';
import { logError } from '#lib/server/core/errorLog.js';
import {
	createFwdLink,
	deleteFwdLink,
	getFwdStats,
	listFwdLinks,
	type FwdLink
} from '#lib/server/data/dataApi.js';
import { defaultTitle, fwdAuthors, normalizeTarget } from '#lib/fwd/links.js';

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

/** Every link the viewer owns, newest first: their sign-in's and their MCP pass's. */
async function ownLinks(cookies: Parameters<typeof readSession>[0]): Promise<FwdLink[]> {
	const authors = fwdAuthors(authorOf(cookies), readAccess(cookies)?.uid);
	const lists = await Promise.all(authors.map((author) => listFwdLinks(author)));
	// The author check keeps the list safe even if the data API ever ignored the filter.
	return lists
		.flat()
		.filter((link) => authors.includes(link.author))
		.sort((a, b) => b.id - a.id);
}

/** The shape the links tab reads when the viewer has no access to it. */
const EMPTY_STATS = { links: 0, clicks: 0, perDay: [], top: [], recent: [] };

export const load: PageServerLoad = async ({ cookies, locals }) => {
	const author = authorOf(cookies);
	// Short links are a paid app feature; the rest of litfass stays open to
	// every signed-in account.
	if (!hasRight(locals, 'apps')) {
		return {
			author,
			canLinks: false,
			links: Promise.resolve([]),
			stats: Promise.resolve(EMPTY_STATS),
			requestId: locals.requestId
		};
	}
	// Both calls go to the data API. They are streamed so the page (and the form to
	// create a link) shows at once; the list and the statistics fill in when ready.
	const links = ownLinks(cookies).then((own) => own.map(withShort));
	const stats = getFwdStats();
	// The page itself says when one of them fails. Until it listens, a rejection must not count
	// as unhandled, because that would end the server process.
	links.catch(() => {});
	stats.catch(() => {});
	return { author, canLinks: true, links, stats, requestId: locals.requestId };
};

export const actions: Actions = {
	create: async (event) => {
		requireRight(event, 'apps');
		const { request, cookies, locals } = event;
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
	delete: async (event) => {
		requireRight(event, 'apps');
		const { request, cookies, locals } = event;
		const id = Number((await request.formData()).get('id'));
		if (!Number.isInteger(id) || id <= 0) return fail(400, { error: 'fwdError' as const });
		try {
			// The data API deletes by id alone, so only let people delete their own links.
			const own = await ownLinks(cookies);
			if (!own.some((link) => link.id === id)) {
				return fail(403, { error: 'fwdNotYours' as const });
			}
			await deleteFwdLink(id);
			return { deleted: id };
		} catch (err) {
			logError('fwd delete', err, { requestId: locals.requestId });
			return fail(500, { error: 'fwdError' as const });
		}
	}
};
