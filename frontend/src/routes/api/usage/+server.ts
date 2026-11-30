import { json } from '@sveltejs/kit';
import { readAccess, takeUsage, usageOf } from '#lib/server/auth/access.js';

export const prerender = false;

export async function GET({ cookies }) {
	const access = readAccess(cookies);
	if (!access) return json({ access: null, usage: { used: 0, limit: 0, unlimited: false } });
	return json({ access: { plan: access.plan }, usage: await usageOf(access) });
}

export async function POST({ cookies }) {
	const access = readAccess(cookies);
	if (!access) return json({ allowed: false, used: 0, limit: 0, unlimited: false });
	return json(await takeUsage(access));
}
