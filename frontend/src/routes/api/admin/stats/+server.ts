import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { error, json } from '@sveltejs/kit';
import { CHANNELS, PROJECTS } from '#lib/projects.js';
import { DOCS } from '#lib/docs.js';
import { verifyTelegram } from '#lib/server/auth/tg.js';
import { getRole, roleSubject } from '#lib/server/data/dataApi.js';
import { fallbackRole } from '#lib/server/auth/identityGrants.js';
import { rightsFor } from '#lib/rights.js';
import { paymentsFromUpdates, subscriptionStats } from '#lib/server/billing/subscriptions.js';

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

	let github = { stars: 0, forks: 0, issues: 0 };
	try {
		const response = await fetch('https://api.github.com/repos/militaernews/mn-sv', {
			headers: process.env.GITHUB_TOKEN
				? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
				: {}
		});
		if (response.ok) {
			const repo = await response.json();
			github = {
				stars: repo.stargazers_count ?? 0,
				forks: repo.forks_count ?? 0,
				issues: repo.open_issues_count ?? 0
			};
		}
	} catch {}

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
	try {
		const raw = await readFile(resolve(process.cwd(), 'mcp/.mcp-usage.json'), 'utf8');
		const store = JSON.parse(raw) as Record<string, { call: number[]; export: number[] }>;
		const rows = Object.values(store);
		subscriptions.mcpCalls = rows.reduce((sum, row) => sum + row.call.length, 0);
		subscriptions.mcpExports = rows.reduce((sum, row) => sum + row.export.length, 0);
	} catch {}

	return json({
		github,
		channels: CHANNELS.length,
		projects: PROJECTS.length,
		docs: DOCS.length,
		subscriptions
	});
}
