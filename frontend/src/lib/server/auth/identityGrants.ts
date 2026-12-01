/** Fallback role grants for when the shared data API is unreachable.
 * Subjects are stored as SHA-256 hashes so the source holds no personal data.
 * `FALLBACK_ROLE_GRANTS` (`<sha256 of subject>:<role>`, comma-separated) adds
 * more without a code change. */
import { createHash } from 'node:crypto';
import type { IdentityRole } from '../data/dataApi.js';

const digest = (value: string) => createHash('sha256').update(value).digest('hex');

const HASHED_GRANTS: Record<string, IdentityRole> = {
	'2c8caee7988008977be9d7f01eff12221aa6d60ef21e226bb543071e9272d7ae': 'admin',
	e9267cb09d9a1d45acf6d8dfd5f4738dd774e5eb59ccea7bdcb463b0b6743f76: 'editor',
	'967e890feca7778c318c76f2380cd5bdbb5ef098f5dad9b18ace09effc57c9e8': 'admin',
	'0dcea2d322ee3cf0f78863322f7b0c4847b587ccb3bc3243e7e10ba2d978cd2c': 'admin'
};

const ROLES = new Set<IdentityRole>(['admin', 'editor']);

function envGrants(): Record<string, IdentityRole> {
	const grants: Record<string, IdentityRole> = {};
	for (const entry of (process.env.FALLBACK_ROLE_GRANTS ?? '').split(',')) {
		const [hash, role] = entry.trim().split(':');
		if (hash && ROLES.has(role as IdentityRole)) grants[hash.toLowerCase()] = role as IdentityRole;
	}
	return grants;
}

/** SHA-256 of a normalised subject, the form grants are stored in. */
export function grantHash(subject: string): string {
	return digest(subject.trim().toLowerCase());
}

/** Returns a stored fallback role for either provider's session, if any. */
export function fallbackRole(subject: string): IdentityRole | null {
	const hash = grantHash(subject);
	return envGrants()[hash] ?? HASHED_GRANTS[hash] ?? null;
}
