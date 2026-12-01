import { error, json } from '@sveltejs/kit';
import { CHANNELS, PROJECTS } from '#lib/projects.js';
import { DOCS } from '#lib/docs.js';
import { verifyTelegram } from '#lib/server/auth/tg.js';
import { getRole, roleSubject } from '#lib/server/data/dataApi.js';
import { fallbackRole } from '#lib/server/auth/identityGrants.js';
import { readAccess } from '#lib/server/auth/access.js';
import { readGithubStats } from '#lib/server/admin/console.js';
import { readMcpUsage } from '#lib/server/telemetry/telemetry.js';
import { paymentsFromUpdates, subscriptionStats } from '#lib/server/billing/subscriptions.js';

export async function GET({ request, cookies }) {
	const uid = verifyTelegram(request.headers.get('x-telegram-init-data') ?? '');
	const byPass = readAccess(cookies)?.plan === 'admin';
	let byRole = false;
	if (uid !== null) {
		const subject = roleSubject({ provider: 'telegram', sub: String(uid) });
		const role = await getRole(subject).catch(() => null);
		byRole = (role ?? fallbackRole(subject)) === 'admin';
	}
	if (!byPass && !byRole) throw error(403, 'Admins only');

	const github = await readGithubStats().catch(() => ({ stars: 0, forks: 0, issues: 0 }));

	const token = process.env.TELEGRAM_BOT_TOKEN ?? '';
	let subscriptions = subscriptionStats([]);
	if (token) {
		try {
			const response = await fetch(`https://api.telegram.org/bot${token}/getUpdates?limit=100`);
			if (response.ok)
				subscriptions = subscriptionStats(paymentsFromUpdates(await response.json()));
		} catch {}
	}

	// MCP usage is written by the local/server-side MCP process, not by Vercel.
	const mcp = await readMcpUsage();
	subscriptions.mcpCalls = mcp.calls;
	subscriptions.mcpExports = mcp.exports;

	return json({
		github,
		channels: CHANNELS.length,
		projects: PROJECTS.length,
		docs: DOCS.length,
		subscriptions
	});
}
