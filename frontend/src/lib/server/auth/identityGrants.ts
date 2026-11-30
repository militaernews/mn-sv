/** Fallback role grants for when the shared data API is unreachable.
 * Subjects are hashed so the deployed configuration holds no personal data. */
import { createHash } from 'node:crypto';
import type { IdentityRole } from '../data/dataApi.js';

const digest = (value: string) => createHash('sha256').update(value).digest('hex');

const HASHED_GRANTS: Record<string, IdentityRole> = {
	// email:pentexnyx.dev@gmail.com
	'2c8caee7988008977be9d7f01eff12221aa6d60ef21e226bb543071e9272d7ae': 'admin',
	// email:militaernews69@gmail.com
	e9267cb09d9a1d45acf6d8dfd5f4738dd774e5eb59ccea7bdcb463b0b6743f76: 'editor',
	// Telegram id 703453307
	'967e890feca7778c318c76f2380cd5bdbb5ef098f5dad9b18ace09effc57c9e8': 'admin',
	// google:113264650415961021191 (legacy session without an email claim)
	'0dcea2d322ee3cf0f78863322f7b0c4847b587ccb3bc3243e7e10ba2d978cd2c': 'admin'
};

/** Returns a stored fallback role for either provider's session, if any. */
export function fallbackRole(subject: string): IdentityRole | null {
	return HASHED_GRANTS[digest(subject.trim().toLowerCase())] ?? null;
}
