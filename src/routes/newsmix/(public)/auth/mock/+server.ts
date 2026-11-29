// @ts-nocheck - migrated from the standalone Newsmix app.
import { redirect } from '@sveltejs/kit';
import { createSession, generateSessionToken } from '#mix/server/auth';
import { db, mockMode } from '#mix/server/db';
import { eq } from 'drizzle-orm';
import { users } from '#mix/server/schema';
import type { RequestHandler } from './$types';

/** Mock login: only available with MOCK_MODE=true. Seeds throwaway users in PGlite. */
export const GET: RequestHandler = async ({ url, cookies }) => {
	if (!mockMode) redirect(404, '/');
	const which = url.searchParams.get('user') === 'user' ? 'mock-user' : 'mock-admin';
	const [user] = await db.select().from(users).where(eq(users.id, which));
	if (!user) redirect(500, '/');
	const token = generateSessionToken();
	await createSession(token, user.id);
	cookies.set('session', token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		maxAge: 60 * 60 * 24 * 30,
		secure: import.meta.env.PROD
	});
	redirect(302, url.searchParams.get('next') || '/');
};
