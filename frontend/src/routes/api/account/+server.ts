import { json } from '@sveltejs/kit';
import { clearAccess } from '#lib/server/auth/access.js';
import { clearSession } from '#lib/server/auth/auth.js';
import { deleteAccount } from '#lib/server/data/dataApi.js';
import { logError } from '#lib/server/core/errorLog.js';

export const prerender = false;

/** Deletes the signed-in account: role, pass, saved channels and personal rows.
 * The subscription ends with it, so both cookies are cleared afterwards. */
export async function DELETE({ locals, cookies }) {
	const viewer = locals.viewer;
	if (!viewer?.signedIn) return json({ error: 'Sign in required' }, { status: 401 });
	try {
		await deleteAccount({
			subject: viewer.sub ?? viewer.id!,
			userId: viewer.id!,
			uid: viewer.uid ?? 0
		});
	} catch (err) {
		logError('account delete failed', err);
		return json({ error: 'Delete failed' }, { status: 502 });
	}
	clearAccess(cookies);
	clearSession(cookies);
	return json({ ok: true });
}
