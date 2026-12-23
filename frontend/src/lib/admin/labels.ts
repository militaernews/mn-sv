/** Plain names for what the backend sends as codes: services and recorded events.
 *  A code without a name here is shown as it is, never as a message key. */
import { m } from '#lib/paraglide/messages.js';
import { getLocale } from '#lib/paraglide/runtime.js';
import { PROJECTS } from '#lib/projects.js';
import { SITE_PAGES } from '#lib/sitePages.js';
import type { GiftStatus } from './gifts.js';
import { roleLabel } from './roles.js';

interface ServiceText {
	name: () => string;
	/** What stops working when the service is down. */
	affects: () => string;
}

const SERVICES: Record<string, ServiceText> = {
	data: { name: m.adminHealthServiceData, affects: m.adminServiceDataAffects },
	viz: { name: m.adminHealthServiceViz, affects: m.adminServiceVizAffects },
	tartar: { name: m.adminServiceTartar, affects: m.adminServiceTartarAffects },
	mcp: { name: m.adminHealthServiceMcp, affects: m.adminServiceMcpAffects }
};

export const serviceName = (code: string) => SERVICES[code]?.name() ?? code;
export const serviceAffects = (code: string) => SERVICES[code]?.affects() ?? null;

const EVENTS: Record<string, () => string> = {
	app_open: m.adminEventAppOpen,
	brand_render: m.adminEventBrandRender,
	collector_assign: m.adminEventCollectorAssign,
	editor_invite_create: m.adminEventInviteCreate,
	editor_invite_redeem: m.adminEventInviteRedeem,
	editor_invite_revoke: m.adminEventInviteRevoke,
	error: m.adminEventError,
	gift_create: m.adminEventGiftCreate,
	gift_redeem: m.adminEventGiftRedeem,
	identity_role_set: m.adminEventRoleSet,
	login: m.adminEventLogin,
	mcp_call: m.adminEventMcpCall,
	mcp_export: m.adminEventMcpExport,
	pass_purchase: m.adminEventPassPurchase,
	push_subscribe: m.adminEventPushOn,
	push_unsubscribe: m.adminEventPushOff,
	usage_reset: m.adminEventUsageReset
};

export const eventName = (kind: string) => EVENTS[kind]?.() ?? kind;

/** The page an event points to by its name ("Newsmix"), anything else as it is. */
export function targetName(target: string): string {
	const path = target.startsWith('/') ? target : `/${target}`;
	const tool = PROJECTS.find(({ href }) => href === path);
	return (
		tool?.text[getLocale() === 'de' ? 'de' : 'en'].name ??
		SITE_PAGES.find(({ href }) => href === path)?.label() ??
		target
	);
}

/** "1 day", "7 days", "3 дні": the right form in every language. */
export const daysText = (days: number): string =>
	new Intl.NumberFormat(getLocale(), {
		style: 'unit',
		unit: 'day',
		unitDisplay: 'long'
	}).format(days);

const GIFTS: Record<string, () => string> = {
	pro: m.adminGiftsKindPro,
	max: m.adminGiftsKindMax,
	reset: m.adminGiftsKindReset
};
export const giftName = (kind: string) => GIFTS[kind]?.() ?? kind;

const GIFT_STATES: Record<GiftStatus, () => string> = {
	active: m.adminGiftsStatusActive,
	scheduled: m.adminGiftsStatusScheduled,
	'used-up': m.adminGiftsStatusUsedUp,
	expired: m.adminGiftsStatusExpired
};
export const giftStateName = (status: GiftStatus) => GIFT_STATES[status]();

const SIGN_INS: Record<string, string> = {
	google: 'Google',
	telegram: 'Telegram',
	webapp: 'Telegram Web App'
};

/** What an event is about in plain words, with the page of the console that shows more of it. */
export function eventTarget({ kind, target }: { kind: string; target: string }): {
	text: string;
	href?: string;
} {
	switch (kind) {
		case 'login':
			return { text: SIGN_INS[target] ?? target };
		case 'gift_redeem':
		case 'pass_purchase':
		case 'push_subscribe':
			return { text: target === 'reset' ? m.adminUsersGiftQuota() : roleLabel(target) };
		case 'gift_create':
			return { text: target, href: `/admin/gifts/${encodeURIComponent(target)}` };
		case 'usage_reset':
			return /^\d+$/.test(target)
				? { text: `#${target}`, href: `/admin/users/${target}` }
				: { text: target };
		default:
			return { text: targetName(target) };
	}
}
