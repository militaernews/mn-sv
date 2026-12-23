/** Plain names for what the backend sends as codes: services and recorded events.
 *  A code without a name here is shown as it is, never as a message key. */
import { m } from '#lib/paraglide/messages.js';
import { SITE_PAGES } from '#lib/sitePages.js';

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
	return SITE_PAGES.find(({ href }) => href === path)?.label() ?? target;
}
