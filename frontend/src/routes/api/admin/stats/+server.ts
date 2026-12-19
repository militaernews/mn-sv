import { error, json } from '@sveltejs/kit';
import { CHANNELS, PROJECTS } from '#lib/projects.js';
import { DOCS } from '#lib/docs.js';
import { verifyTelegram } from '#lib/server/auth/tg.js';
import { getRole, roleSubject } from '#lib/server/data/dataApi.js';
import { fallbackRole } from '#lib/server/auth/identityGrants.js';
import { rightsFor } from '#lib/rights.js';
import { cached } from '#lib/server/core/cache.js';
import { readGithubStats } from '#lib/server/admin/console.js';
import { readMcpUsage } from '#lib/server/telemetry/telemetry.js';
import { fetchRecentPayments, subscriptionStats } from '#lib/server/billing/subscriptions.js';

/** Admins only: by site session, or by verified Telegram WebApp launch data. */
export async function GET({ request, locals }) {
	const uid = verifyTelegram(request.headers.get('x-telegram-init-data') ?? '');
	const byPass = locals.viewer.rights.has('admin');
	let byRole = false;
	if (uid !== null) {
		const subject = roleSubject({ provider: 'telegram', sub: String(uid) });
		const role = await getRole(subject).catch(() => null);
		byRole = rightsFor(role ?? fallbackRole(subject)).has('admin');
	}
	if (!byPass && !byRole) throw error(403, 'Admins only');

	// The three network sources are independent, and the admin page asks often
	// enough that a minute of cache is worth it.
	const payload = await cached('admin:stats', { ttlMs: 60_000 }, async () => {
		const [github, payments, mcp] = await Promise.all([
			readGithubStats().catch(() => ({ stars: 0, forks: 0, issues: 0 })),
			fetchRecentPayments(),
			// MCP usage is written by the local/server-side MCP process, not by Vercel.
			readMcpUsage()
		]);
		const subscriptions = subscriptionStats(payments);
		subscriptions.mcpCalls = mcp.calls;
		subscriptions.mcpExports = mcp.exports;
		return {
			github,
			channels: CHANNELS.length,
			projects: PROJECTS.length,
			docs: DOCS.length,
			subscriptions
		};
	});

	return json(payload);
}
