/** Role hierarchy and labels. The hierarchy and the rights it grants live in
 * `#lib/rights.ts` so the browser can share the names; check rights, not roles. */
export { ROLES, hasRole, isRole, type Role } from '#lib/rights.js';

export function roleLabel(role: string | null | undefined): string {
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
