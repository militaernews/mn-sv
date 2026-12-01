/** Validation for the admin console's forms. Pure functions: each returns the
 * parsed values or the Paraglide key of the message to show. */

export type Parsed<T> = { ok: true; value: T } | { ok: false; message: string };

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

function clampDays(raw: string, fallback: number, max = 90): number | null {
	if (raw === '') return fallback;
	const days = Number(raw);
	if (!Number.isInteger(days) || days < 1 || days > max) return null;
	return days;
}

export type GrantRole = 'admin' | 'editor';

/** Grant form: a Google email or a Telegram id plus the role to give. */
export function parseRoleGrant(form: FormData): Parsed<{ subject: string; role: GrantRole }> {
	const provider = text(form, 'provider');
	const value = text(form, 'value');
	const role = text(form, 'role');
	if (role !== 'admin' && role !== 'editor') return { ok: false, message: 'adminRolesInvalid' };
	if (provider === 'telegram') {
		if (!/^\d{1,15}$/.test(value) || Number(value) <= 0)
			return { ok: false, message: 'adminRolesInvalidTelegram' };
		return { ok: true, value: { subject: `tg:${Number(value)}`, role } };
	}
	if (provider === 'google') {
		if (value.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value))
			return { ok: false, message: 'adminRolesInvalidEmail' };
		return { ok: true, value: { subject: `email:${value.toLowerCase()}`, role } };
	}
	return { ok: false, message: 'adminRolesInvalid' };
}

/** Revoke form: the stored subject, posted verbatim from the grants table. */
export function parseRoleRevoke(form: FormData): Parsed<{ subject: string }> {
	const subject = text(form, 'subject').toLowerCase();
	if (!/^(email|tg|google):\S{1,254}$/.test(subject))
		return { ok: false, message: 'adminRolesInvalid' };
	return { ok: true, value: { subject } };
}

/** Editor invite form: a Telegram id, an optional display name and a validity. */
export function parseInvite(
	form: FormData
): Parsed<{ telegramId: number; username: string | null; days: number }> {
	const rawId = text(form, 'telegramId');
	if (!/^\d{1,15}$/.test(rawId) || Number(rawId) <= 0)
		return { ok: false, message: 'adminRolesInvalidTelegram' };
	const days = clampDays(text(form, 'days'), 7);
	if (days === null) return { ok: false, message: 'adminFormInvalidDays' };
	const username = text(form, 'username').replace(/^@/, '').slice(0, 64) || null;
	return { ok: true, value: { telegramId: Number(rawId), username, days } };
}

export function parseInviteRevoke(form: FormData): Parsed<{ code: string }> {
	const code = text(form, 'code');
	if (!/^[A-Za-z0-9_-]{1,64}$/.test(code)) return { ok: false, message: 'adminInvitesInvalidCode' };
	return { ok: true, value: { code } };
}

/** Most sources one bulk move may carry (matches the data API). */
export const MAX_ASSIGN = 1000;

const channelId = (raw: string): number | null =>
	/^-?\d{1,19}$/.test(raw) && Number.isSafeInteger(Number(raw)) && Number(raw) !== 0
		? Number(raw)
		: null;
const accountId = (raw: string): number | null =>
	/^\d{1,15}$/.test(raw) && Number(raw) > 0 ? Number(raw) : null;

/** Bulk move: the checked `channel` boxes and the target account in `apiId`. */
export function parseAssign(form: FormData): Parsed<{ channelIds: number[]; apiId: number }> {
	const ids = new Set<number>();
	for (const raw of form.getAll('channel')) {
		const id = channelId(String(raw).trim());
		if (id === null) return { ok: false, message: 'adminCollectorsInvalidSource' };
		ids.add(id);
	}
	if (ids.size === 0) return { ok: false, message: 'adminCollectorsNoneSelected' };
	if (ids.size > MAX_ASSIGN) return { ok: false, message: 'adminCollectorsTooMany' };
	const apiId = accountId(text(form, 'apiId'));
	if (apiId === null) return { ok: false, message: 'adminCollectorsInvalidAccount' };
	return { ok: true, value: { channelIds: [...ids], apiId } };
}

/** Per-row move: the row's button posts `move=<channel id>`, its select `to-<channel id>`. */
export function parseMove(form: FormData): Parsed<{ channelIds: number[]; apiId: number }> {
	const raw = text(form, 'move');
	const id = channelId(raw);
	if (id === null) return { ok: false, message: 'adminCollectorsInvalidSource' };
	const apiId = accountId(text(form, `to-${raw}`));
	if (apiId === null) return { ok: false, message: 'adminCollectorsInvalidAccount' };
	return { ok: true, value: { channelIds: [id], apiId } };
}

export const GIFT_KINDS = ['pro', 'max', 'reset'] as const;
export type GiftKind = (typeof GIFT_KINDS)[number];

/** Gift form. Without a custom code the caller generates one. */
export function parseGift(
	form: FormData
): Parsed<{ code: string | null; kind: GiftKind; days: number }> {
	const kind = text(form, 'kind');
	if (!(GIFT_KINDS as readonly string[]).includes(kind))
		return { ok: false, message: 'adminGiftsInvalidKind' };
	const days = clampDays(text(form, 'days'), 30);
	if (days === null) return { ok: false, message: 'adminFormInvalidDays' };
	const code = text(form, 'code');
	if (code && !/^[A-Za-z0-9_-]{4,64}$/.test(code))
		return { ok: false, message: 'adminGiftsInvalidCode' };
	return { ok: true, value: { code: code || null, kind: kind as GiftKind, days } };
}
