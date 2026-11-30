import { json } from '@sveltejs/kit';
import { requireAdmin } from '#lib/server/billing/admin.js';
import { readAdminTelemetry } from '#lib/server/telemetry/telemetry.js';

export const prerender = false;

export async function GET({ request, cookies, url }) {
	requireAdmin(request, cookies);
	const days = Math.min(Math.max(Number(url.searchParams.get('days')) || 14, 1), 90);
	return json(await readAdminTelemetry(days));
}
