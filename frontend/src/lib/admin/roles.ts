/** Labels and tones for roles in the admin console. Browser-safe. */
import { m } from '#lib/paraglide/messages.js';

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
