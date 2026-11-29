/** Access levels, highest first. Keep this the single source of truth for permissions. */
export type Role = 'admin' | 'editor' | 'max' | 'pro' | 'free';

export const ROLES: readonly Role[] = ['admin', 'editor', 'max', 'pro', 'free'];

const RANK: Record<Role, number> = {
	free: 0,
	pro: 1,
	max: 2,
	editor: 3,
	admin: 4
};

/** True when `role` is at least as high as `minimum` in the hierarchy. */
export function hasRole(role: Role | string | null | undefined, minimum: Role): boolean {
	return Boolean(role && RANK[role as Role] !== undefined && RANK[role as Role] >= RANK[minimum]);
}

/** Admins, editors and Max subscribers are not counted against a usage quota. */
export function isUnlimited(role: Role | string | null | undefined): boolean {
	return hasRole(role, 'max');
}

/** Custom watermarks and the brand tools are available from Max upwards. */
export function canUseBrandTools(role: Role | string | null | undefined): boolean {
	return hasRole(role, 'max');
}

/** Telemetry is strictly admin-only; editors deliberately cannot see it. */
export function canViewTelemetry(role: Role | string | null | undefined): boolean {
	return hasRole(role, 'admin');
}

/** Managing users and editor invites is strictly admin-only. */
export function canManageUsers(role: Role | string | null | undefined): boolean {
	return hasRole(role, 'admin');
}

export function roleLabel(role: Role | string | null | undefined): string {
	switch (role) {
		case 'admin':
			return 'Admin';
		case 'editor':
			return 'Redakteur';
		case 'max':
			return 'Max';
		case 'pro':
			return 'Pro';
		default:
			return 'Gast';
	}
}
