// @ts-nocheck - migrated from the standalone Newsmix app.
import { redirect } from '@sveltejs/kit';
import { invalidateSession } from '#mix/server/auth';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, cookies }) => {
	if (locals.session) {
		await invalidateSession(locals.session.id);
	}

	cookies.delete('session', { path: '/' });
	redirect(302, '/newsmix/');
};
