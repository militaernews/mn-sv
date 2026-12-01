/** Role grant and revoke actions, shared by the access page and a user's detail page. */
import type { RequestEvent } from '@sveltejs/kit';
import { actionFail, actionOk, backendWrite } from './console.js';
import { parseRoleGrant, parseRoleRevoke } from './forms.js';
import { setRole, type IdentityRole } from '../data/dataApi.js';
import { getUser, updateUser } from '../newsmix/newsmixApi.js';
import { track } from '../telemetry/telemetry.js';

type ActionEvent = Pick<RequestEvent, 'request' | 'cookies'>;

/** Newsmix moderation uses users.is_admin; keep it in step with the role. Best effort. */
async function syncNewsmixAdmin(subject: string, role: IdentityRole | null) {
	try {
		const user = subject.startsWith('email:')
			? await getUser({ email: subject.slice('email:'.length) })
			: subject.startsWith('tg:')
				? await getUser({ telegramId: Number(subject.slice('tg:'.length)) })
				: null;
		if (user) await updateUser(user.id, { isAdmin: role === 'admin' });
	} catch {
		// The role itself is saved; Newsmix catches up on the next change.
	}
}

export async function grantRoleAction({ request, cookies }: ActionEvent) {
	const parsed = parseRoleGrant(await request.formData());
	if (!parsed.ok) return actionFail(400, parsed.message);
	const { subject, role } = parsed.value;
	const failed = await backendWrite(() => setRole(subject, role));
	if (failed) return failed;
	await syncNewsmixAdmin(subject, role);
	await track(request, cookies, 'identity_role_set', subject, { role }).catch(() => {});
	return actionOk('adminRolesGranted', subject);
}

export async function revokeRoleAction({ request, cookies }: ActionEvent) {
	const parsed = parseRoleRevoke(await request.formData());
	if (!parsed.ok) return actionFail(400, parsed.message);
	const { subject } = parsed.value;
	const failed = await backendWrite(() => setRole(subject, null));
	if (failed) return failed;
	await syncNewsmixAdmin(subject, null);
	await track(request, cookies, 'identity_role_set', subject, { role: 'none' }).catch(() => {});
	return actionOk('adminRolesRevoked', subject);
}
