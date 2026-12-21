import { section } from '#lib/server/admin/console.js';
import { userIdentity, userLabel } from '#lib/server/admin/users.js';
import { listAdminUsers, listRoles } from '#lib/server/data/dataApi.js';

/** Users seen in events, searchable by uid, email, Telegram id or name. */
export const load = async ({ parent, url }) => {
	await parent();
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const [users, roles] = await Promise.all([
		section(() => listAdminUsers(q, 200)),
		section(() => listRoles())
	]);
	const grants = new Map(roles.ok ? roles.data.map((row) => [row.subject, row.role]) : []);
	return {
		q,
		users: users.ok
			? {
					ok: true as const,
					data: users.data.map((user) => {
						const identity = userIdentity(user.login);
						return {
							uid: user.uid,
							label: userLabel(user.uid, identity),
							firstName: user.firstName ?? '',
							username: user.username ?? null,
							email: identity.email,
							telegramId: identity.telegramId,
							provider: identity.provider,
							grant: identity.subject ? (grants.get(identity.subject) ?? null) : null,
							lastRole: user.role,
							events: user.events,
							firstAt: user.firstAt,
							lastAt: user.lastAt
						};
					})
				}
			: users
	};
};
