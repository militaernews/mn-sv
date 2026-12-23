import { mapSection } from '#lib/admin/section.js';
import { section } from '#lib/server/admin/console.js';
import { listPerson, roleSources } from '#lib/server/admin/users.js';
import { listAdminUsers, listEditorInvites, listRoles } from '#lib/server/data/dataApi.js';

/** The most people one answer holds. */
const LIMIT = 200;

/** Users seen in events, searchable by uid, email, Telegram id or name. */
export const load = async ({ parent, url }) => {
	await parent();
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const [users, roles, invites] = await Promise.all([
		section(() => listAdminUsers(q, LIMIT)),
		section(() => listRoles()),
		section(() => listEditorInvites())
	]);
	const sources = roleSources(roles, invites);
	return {
		q,
		limit: LIMIT,
		checkedAt: Date.now(),
		/** Why the direct roles are missing, if they are. */
		rolesError: roles.ok ? null : roles.error,
		users: mapSection(users, (rows) => rows.map((user) => listPerson(user, sources)))
	};
};
