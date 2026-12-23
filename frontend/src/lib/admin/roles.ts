/** Labels and tones for roles in the admin console. Browser-safe. */
import { m } from '#lib/paraglide/messages.js';
import type { Right } from '#lib/rights.js';

const LABELS: Record<string, () => string> = {
	admin: m.adminRolesAdminLabel,
	editor: m.adminRolesEditorLabel,
	max: m.adminUsersRoleMax,
	pro: m.adminUsersRolePro,
	free: m.adminUsersRoleFree
};

export const roleLabel = (role: string | null | undefined) =>
	LABELS[role ?? 'free']?.() ?? String(role);

export function roleTone(role: string | null | undefined): 'ok' | 'warn' | undefined {
	if (role === 'admin') return 'warn';
	if (role === 'editor' || role === 'max' || role === 'pro') return 'ok';
	return undefined;
}

/** What each right means for the person who has it. */
export const RIGHT_LABELS: Record<Right, () => string> = {
	apps: m.adminRightApps,
	unlimited: m.adminUsersUnlimited,
	brand: m.adminRightBrand,
	history: m.adminRightHistory,
	moderate: m.adminRightModerate,
	admin: m.adminRightAdmin
};

/** What the form for a role needs for a subject such as `email:…` or `tg:…`; null for others. */
export function grantFields(subject: string): { provider: string; value: string } | null {
	const [, kind, value] = subject.match(/^(email|tg):(.+)$/) ?? [];
	return value ? { provider: kind === 'tg' ? 'telegram' : 'google', value } : null;
}
