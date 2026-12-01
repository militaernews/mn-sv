import { CHANNELS, PROJECTS } from '#lib/projects.js';
import { DOCS } from '#lib/docs.js';
import { readGithubStats, section } from '#lib/server/admin/console.js';
import { recentErrors } from '#lib/server/core/errorLog.js';
import {
	dataApiStatus,
	getHealth,
	getServiceStatus,
	listEditorInvites,
	listRoles
} from '#lib/server/data/dataApi.js';
import { readAdminTelemetry } from '#lib/server/telemetry/telemetry.js';

/** Overview: the key figures of every section, each loaded on its own. */
export const load = async ({ parent }) => {
	await parent();
	const now = Date.now();
	const [telemetry, roles, invites, services, health, github] = await Promise.all([
		section(async () => {
			const t = await readAdminTelemetry(14, { strict: true });
			const count = (kind: string) => t.byKind.find(([key]) => key === kind)?.[1] ?? 0;
			return {
				total: t.total,
				uniqueUsers: t.uniqueUsers,
				series: t.series,
				mcp: t.mcp,
				logins: count('login'),
				appOpens: count('app_open'),
				gifts: count('gift_create'),
				topKinds: t.byKind.slice(0, 5)
			};
		}),
		section(async () => {
			const rows = await listRoles();
			return {
				admins: rows.filter((row) => row.role === 'admin').length,
				editors: rows.filter((row) => row.role === 'editor').length
			};
		}),
		section(async () => {
			const rows = await listEditorInvites();
			return {
				open: rows.filter((row) => !row.usedAt && !row.revokedAt && row.expiresAt > now).length,
				redeemed: rows.filter((row) => row.usedAt).length
			};
		}),
		section(getServiceStatus),
		section(async () => {
			const h = await getHealth();
			return {
				dbPretty: h.dbPretty,
				connections: h.connections,
				cpuPercent: h.host?.cpuPercent ?? null,
				memoryPercent: h.host?.memory?.percent ?? null,
				diskPercent: h.host?.disk?.percent ?? null
			};
		}),
		section(readGithubStats)
	]);
	return {
		telemetry,
		roles,
		invites,
		services,
		health,
		github,
		catalog: { channels: CHANNELS.length, projects: PROJECTS.length, docs: DOCS.length },
		errors: recentErrors(5),
		config: dataApiStatus()
	};
};
