/** The admin console's view of one user: who they are, what they may do and
 * how their passes came about. Everything here is pure, so it is tested without
 * a backend; the page loader only gathers the inputs. */
import { PLANS, type PaidPlan } from '#lib/plans.js';
import { hasRole, isRole, rightsFor, type Role } from '#lib/rights.js';
import { inviteAccessEnd, type Holder } from '#lib/admin/access.js';
import { personName, type Person } from '#lib/admin/people.js';
import type { Section } from '#lib/admin/section.js';
import { fallbackRole } from '../auth/identityGrants.js';
import type {
	AdminUserDetail,
	AdminUserRow,
	EditorInvite,
	IdentityRoleRow,
	StoredPass,
	UserLogin
} from '../data/dataApi.js';
import { parsePaymentPayload, type Payment } from '../billing/subscriptions.js';

const DAY = 86_400_000;

/** A positive integer uid from a route or form, or null. */
export function routeUid(raw: string): number | null {
	if (!/^\d{1,15}$/.test(raw)) return null;
	const uid = Number(raw);
	return uid > 0 ? uid : null;
}

export interface UserIdentity {
	subject: string | null;
	provider: 'google' | 'telegram' | null;
	email: string | null;
	telegramId: number | null;
	name: string | null;
}

/** Read the identity a login event recorded. Unknown shapes give empty fields. */
export function userIdentity(login: UserLogin | null | undefined): UserIdentity {
	const subject = typeof login?.subject === 'string' ? login.subject.toLowerCase() : null;
	const email = subject?.startsWith('email:') ? subject.slice('email:'.length) : null;
	const tg = subject?.startsWith('tg:') ? Number(subject.slice('tg:'.length)) : NaN;
	const provider =
		login?.provider === 'google' || login?.provider === 'telegram'
			? login.provider
			: email || subject?.startsWith('google:')
				? 'google'
				: Number.isFinite(tg)
					? 'telegram'
					: null;
	return {
		subject,
		provider,
		email,
		telegramId: Number.isSafeInteger(tg) && tg > 0 ? tg : null,
		name: typeof login?.name === 'string' && login.name.trim() ? login.name.trim() : null
	};
}

export type PassSource = 'gift' | 'purchase' | 'reward';

/** What ten invited people with a pass are worth, once. The profile page grants it. */
const REWARD = { kind: 'referral10', plan: 'pro', days: 7 } as const;

/** One pass in a user's history, with the window it covered. */
export interface PassEntry {
	at: number;
	source: PassSource;
	plan: PaidPlan;
	days: number;
	/** The code of a gift, empty for the others. */
	ref: string;
	from: number;
	until: number;
}

export interface ActivePass {
	plan: PaidPlan;
	until: number;
	/** `stored`: only the end is known, from the pass kept for the Telegram account. */
	source: PassSource | 'stored';
	ref: string;
}

export interface PassHistory {
	entries: PassEntry[];
	/** The pass in force now, if any. */
	active: ActivePass | null;
}

/** The purchases of one uid. Telegram forgets a payment after a day; the event of its
 * activation stays. Both together are one purchase. */
export function knownPurchases(
	uid: number,
	history: AdminUserDetail['history'],
	payments: Payment[]
): Payment[] {
	const recorded = history
		.filter(({ kind, target }) => kind === 'pass_purchase' && Object.hasOwn(PLANS, target))
		.map(({ at, target }) => ({ payload: `mn:${target}:${uid}`, date: at }));
	const waiting = payments.filter(
		({ payload, date }) =>
			!recorded.some((one) => one.payload === payload && Math.abs(one.date - date) < 2 * DAY)
	);
	return [...recorded, ...waiting];
}

/** Gifts, Stars purchases and the invite reward for one uid, replayed the way the
 * site grants them. A user holds one pass: each new one takes effect at once with
 * its own plan. A gift adds its days to what is left of the current pass; the
 * others run for their days from the moment they came. Reset gifts only clear the
 * quota and are left out. Newest first. */
export function passHistory(
	uid: number,
	gifts: AdminUserDetail['gifts'],
	payments: Payment[],
	now = Date.now(),
	rewards: AdminUserDetail['rewards'] = []
): PassHistory {
	const raw: Omit<PassEntry, 'from' | 'until'>[] = [];
	for (const gift of gifts) {
		if ((gift.kind !== 'pro' && gift.kind !== 'max') || !gift.redeemedAt) continue;
		raw.push({
			at: gift.redeemedAt,
			source: 'gift',
			plan: gift.kind,
			days: gift.days,
			ref: gift.code
		});
	}
	for (const payment of payments) {
		const parsed = parsePaymentPayload(payment.payload);
		if (!parsed || parsed.uid !== uid || !payment.date) continue;
		raw.push({
			at: payment.date,
			source: 'purchase',
			plan: parsed.plan,
			days: PLANS[parsed.plan].days,
			ref: ''
		});
	}
	for (const { kind, grantedAt } of rewards) {
		if (kind !== REWARD.kind || !grantedAt) continue;
		raw.push({ at: grantedAt, source: 'reward', plan: REWARD.plan, days: REWARD.days, ref: '' });
	}
	raw.sort((a, b) => a.at - b.at);

	let end = 0;
	const entries = raw.map((entry) => {
		const start = entry.source === 'gift' ? Math.max(entry.at, end) : entry.at;
		const until = start + entry.days * DAY;
		end = until;
		return { ...entry, from: entry.at, until };
	});

	const last = entries.at(-1);
	const active =
		last && last.from <= now && last.until > now
			? { plan: last.plan, until: last.until, source: last.source, ref: last.ref }
			: null;
	return { entries: entries.reverse(), active };
}

/** The pass that counts, decided the way the site does it: the one stored for the Telegram
 * account wins when it ends later than those that are known. */
export function countingPass(
	{ entries, active }: PassHistory,
	stored: StoredPass | null,
	now = Date.now()
): ActivePass | null {
	if (!stored || stored.exp <= now || stored.exp <= (active?.until ?? 0)) return active;
	// The end is stored at the activation, seconds away from what the history says.
	const same = entries.find(
		({ plan, until }) => plan === stored.plan && Math.abs(until - stored.exp) < DAY
	);
	return {
		plan: stored.plan,
		until: stored.exp,
		source: same?.source ?? 'stored',
		ref: same?.ref ?? ''
	};
}

/** A plan somebody had at the last visit although no pass is known here: only Telegram accounts
 * have a stored one. It counts for as long as a pass lasts. */
export function seenPlan(
	role: string | null,
	lastAt: number | null,
	now = Date.now()
): PaidPlan | null {
	if (role !== 'pro' && role !== 'max') return null;
	return lastAt && now - lastAt < PLANS[role].days * DAY ? role : null;
}

export type GiftStatus = 'active' | 'merged' | 'ended' | 'reset';

/** One redeemed gift code, with the window it covered and whether it still runs. */
export interface GiftEntry {
	code: string;
	kind: string;
	days: number;
	redeemedAt: number | null;
	/** End of the pass it was part of, or null for a quota reset or an unredeemed code. */
	until: number | null;
	status: GiftStatus;
}

/** Gift claims replayed against the pass history: `active` for the gift behind the
 * pass in force, `merged` for one whose days were folded into a later pass,
 * `ended` for an expired window and `reset` for a one-off quota reset. */
export function giftHistory(
	gifts: AdminUserDetail['gifts'],
	passes: PassHistory,
	now = Date.now()
): GiftEntry[] {
	return gifts.map((gift) => {
		if (gift.kind === 'reset') {
			return { ...gift, until: null, status: 'reset' as const };
		}
		const entry = passes.entries.find((pass) => pass.source === 'gift' && pass.ref === gift.code);
		const until = entry?.until ?? (gift.redeemedAt ? gift.redeemedAt + gift.days * DAY : null);
		const active = passes.active?.source === 'gift' && passes.active.ref === gift.code;
		const status: GiftStatus = active
			? 'active'
			: until !== null && until > now
				? 'merged'
				: 'ended';
		return { ...gift, until, status };
	});
}

/** The stored admin/editor grant for this identity, if any. */
export function grantFor(identity: UserIdentity, roles: IdentityRoleRow[]): IdentityRoleRow | null {
	if (!identity.subject) return null;
	return roles.find((row) => row.subject.toLowerCase() === identity.subject) ?? null;
}

/** A role that is built into the site for this identity. It counts where none is stored, and
 * no action here can take it away. */
export const builtInRole = (identity: UserIdentity) =>
	identity.subject ? fallbackRole(identity.subject) : null;

/** Until when a redeemed invite makes this Telegram account an editor. The role comes from the
 * active redeemed invite on the data API, so it follows the account across devices and ends when
 * the invite is revoked or expires. */
export function invitedUntil(
	invites: readonly EditorInvite[],
	telegramId: number | null,
	now = Date.now()
): number | null {
	const ends = invites
		.filter((invite) => telegramId && invite.telegramId === telegramId)
		.map((invite) => inviteAccessEnd(invite) ?? 0);
	const last = Math.max(0, ...ends);
	return last > now ? last : null;
}

export interface UserLimits {
	role: Role;
	unlimited: boolean;
	/** Daily app opens for limited plans; null when unlimited or without app access. */
	limit: number | null;
	used24h: number;
	rights: string[];
}

/** The effective role (the stored grant or the active pass, the higher wins) and
 * what it allows. The role seen in events is shown separately: it may be stale. */
export function userLimits(
	grant: Pick<IdentityRoleRow, 'role'> | null,
	pass: Pick<ActivePass, 'plan'> | null,
	used24h: number,
	dailyLimit: number
): UserLimits {
	const candidates: Role[] = ['free'];
	if (grant && isRole(grant.role)) candidates.push(grant.role);
	if (pass) candidates.push(pass.plan);
	const role = candidates.reduce((best, next) => (hasRole(next, best) ? next : best));
	const rights = rightsFor(role);
	const unlimited = rights.has('unlimited');
	return {
		role,
		unlimited,
		limit: unlimited || !rights.has('apps') ? null : dailyLimit,
		used24h,
		rights: [...rights]
	};
}

/** The label shown for a user in lists: name, email or Telegram id, else the uid. */
export function userLabel(uid: number, identity: UserIdentity): string {
	return (
		identity.name ??
		identity.email ??
		(identity.telegramId ? `tg:${identity.telegramId}` : null) ??
		`#${uid}`
	);
}

/** What is stored about roles; null for a part that could not be read. */
export interface RoleSources {
	roles: ReadonlyMap<string, string> | null;
	invites: readonly EditorInvite[] | null;
	now?: number;
}
export const roleSources = (
	roles: Section<IdentityRoleRow[]>,
	invites: Section<EditorInvite[]>
): RoleSources => ({
	roles: roles.ok
		? new Map(roles.data.map(({ subject, role }) => [subject.toLowerCase(), role]))
		: null,
	invites: invites.ok ? invites.data : null
});

/** A row of the user list. A direct role counts at once, an invite until it ends. A paid plan is
 * only known from the last visit; the roles of that visit mean nothing any more once nothing
 * that is stored gives them. */
export function listPerson(
	user: AdminUserRow,
	{ roles, invites, now = Date.now() }: RoleSources
): Person {
	const identity = userIdentity(user.login);
	const direct = identity.subject
		? (roles?.get(identity.subject) ?? builtInRole(identity))
		: undefined;
	const invited = invites && invitedUntil(invites, identity.telegramId, now) ? 'editor' : null;
	const current = direct ?? invited;
	const removed =
		!current &&
		roles !== null &&
		hasRole(user.role, 'editor') &&
		(invites !== null || user.role === 'admin');
	return {
		uid: user.uid,
		label: userLabel(user.uid, identity),
		subject: identity.subject,
		name: identity.name,
		firstName: user.firstName ?? '',
		username: user.username ?? null,
		email: identity.email,
		telegramId: identity.telegramId,
		role: current ?? (removed ? 'free' : user.role),
		formerRole: removed ? user.role : null,
		events: user.events,
		firstAt: user.firstAt,
		lastAt: user.lastAt
	};
}

/** Everybody who may do more than a pass allows, from all three sources, the latest change
 * first. A stored role counts before the one that is built in, and both before an invite. */
export function roleHolders({
	roles,
	invites,
	people,
	self,
	now = Date.now()
}: {
	roles: readonly IdentityRoleRow[];
	invites: readonly EditorInvite[];
	people: readonly Person[];
	/** The subject of the viewer. */
	self: string | null;
	now?: number;
}): Holder[] {
	const known = new Map<string, Person>();
	// The most recent visit comes first; it knows the latest name.
	for (const person of people)
		if (person.subject && !known.has(person.subject)) known.set(person.subject, person);

	const holders = new Map<string, Holder>();
	const add = (
		subject: string,
		role: Holder['role'],
		source: Holder['source'],
		more: Partial<Holder> = {}
	) => {
		if (holders.has(subject)) return;
		const person = known.get(subject);
		holders.set(subject, {
			subject,
			role,
			source,
			since: null,
			until: null,
			self: subject === self,
			uid: person?.uid ?? null,
			lastAt: person?.lastAt ?? null,
			...more,
			name: person ? personName(person) : (more.name ?? null)
		});
	};
	for (const { subject, role, grantedAt } of roles)
		add(subject.toLowerCase(), role, 'direct', { since: grantedAt > 1 ? grantedAt : null });
	for (const subject of known.keys()) {
		const role = fallbackRole(subject);
		if (role) add(subject, role, 'site');
	}
	for (const { telegramId, username, usedAt } of invites) {
		const until = invitedUntil(invites, telegramId, now);
		if (until && usedAt)
			add(`tg:${telegramId}`, 'editor', 'invite', { since: usedAt, until, name: username || null });
	}
	return [...holders.values()].sort((a, b) => (b.since ?? 0) - (a.since ?? 0));
}
