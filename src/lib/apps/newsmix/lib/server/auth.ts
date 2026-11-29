// @ts-nocheck - migrated from the standalone Newsmix app.
// src/lib/server/auth.ts
import { Google } from 'arctic';
import { encodeBase32LowerCaseNoPadding, encodeHexLowerCase } from '@oslojs/encoding';
import { sha256 } from '@oslojs/crypto/sha2';
const env = process.env;
import { deleteSession, getSession, insertSession } from './newsmixApi';

export const google = new Google(
	env.GOOGLE_CLIENT_ID || 'mock-client',
	env.GOOGLE_CLIENT_SECRET || 'mock-secret',
	env.GOOGLE_REDIRECT_URI || 'http://localhost:5173/auth/callback/google'
);

export function generateSessionToken(): string {
	const bytes = new Uint8Array(20);
	crypto.getRandomValues(bytes);
	return encodeBase32LowerCaseNoPadding(bytes);
}

export async function createSession(token: string, userId: string) {
	const sessionId = encodeHexLowerCase(sha256(new TextEncoder().encode(token)));
	const session = {
		id: sessionId,
		userId,
		expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30) // 30 days
	};
	await insertSession(session);
	return session;
}

export async function validateSessionToken(token: string) {
	const sessionId = encodeHexLowerCase(sha256(new TextEncoder().encode(token)));
	const result = await getSession(sessionId);
	if (!result) return null;
	const { user, session } = result;

	if (Date.now() >= new Date(session.expiresAt).getTime()) {
		await deleteSession(session.id);
		return null;
	}

	return { session, user };
}

export async function invalidateSession(sessionId: string) {
	await deleteSession(sessionId);
}
