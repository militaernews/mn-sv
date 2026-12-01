import { json } from '@sveltejs/kit';
import { requireRight } from '#lib/server/auth/viewer.js';
import { readAdminTelemetry } from '#lib/server/telemetry/telemetry.js';

export const prerender = false;

export async function GET({ locals, url }) {
	requireRight(locals, 'admin');
	const days = Math.min(Math.max(Number(url.searchParams.get('days')) || 14, 1), 90);
	return json(await readAdminTelemetry(days));
}
