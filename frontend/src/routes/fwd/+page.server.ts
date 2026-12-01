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

function authorOf(cookies: Parameters<typeof readSession>[0]): string {
	const session = readSession(cookies);
	return session?.email?.trim().toLowerCase() || session?.sub || '';
}

/** Public short-link prefix. The gateway serves /s/<id> on one URL. */
const shortBase = () =>
	(process.env.FWD_BASE_URL || 'https://mn.tail865185.ts.net:8443/s').replace(/\/$/, '');

export const load: PageServerLoad = async ({ cookies, locals }) => {
	const author = authorOf(cookies);
	const [links, stats] = await Promise.all([listFwdLinks(author), getFwdStats()]);
	return {
		author,
		links: links.map((link) => ({ ...link, short: `${shortBase()}/${link.id}` })),
		stats,
		requestId: locals.requestId
	};
};

export const actions: Actions = {
	create: async ({ request, cookies, locals }) => {
		const author = authorOf(cookies);
		const form = await request.formData();
		const target = String(form.get('target') ?? '').trim();
		const title = String(form.get('title') ?? '').trim();
		if (!/^https?:\/\/\S+$/i.test(target)) return fail(400, { error: 'fwdInvalidUrl' });
		if (!title) return fail(400, { error: 'fwdInvalidUrl' });
		try {
			const link: FwdLink = await createFwdLink(author, target, title);
			return { success: true, short: `${shortBase()}/${link.id}`, title: link.title };
		} catch (err) {
			logError('fwd create', err, { requestId: locals.requestId });
			return fail(500, { error: 'fwdError' });
		}
	},
	delete: async ({ request, cookies, locals }) => {
		const id = Number((await request.formData()).get('id'));
		if (!Number.isInteger(id) || id <= 0) return fail(400, { error: 'fwdError' });
		try {
			await deleteFwdLink(id);
			return { success: true, deleted: id };
		} catch (err) {
			logError('fwd delete', err, { requestId: locals.requestId });
			return fail(500, { error: 'fwdError' });
		}
	}
};
