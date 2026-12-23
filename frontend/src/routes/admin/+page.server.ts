import { CHANNELS, PROJECTS } from '#lib/projects.js';
import { DOCS } from '#lib/docs.js';
import { attention } from '#lib/admin/attention.js';
import { giftStatus } from '#lib/admin/gifts.js';
import { mapSection } from '#lib/admin/section.js';
import { readGithubStats, section } from '#lib/server/admin/console.js';
import { readUsagePeriod } from '#lib/server/admin/usage.js';
import { recentErrors } from '#lib/server/core/errorLog.js';
import {
	dataApiStatus,
	getCollectorOverview,
	getHealth,
	getServiceStatus,
	listEditorInvites,
	listGifts,
	listRoles
} from '#lib/server/data/dataApi.js';

/** The overview compares two weeks with the two before. */
const DAYS = 14;

/** Overview: what needs attention and the key figures of every section, each loaded on its own. */
export const load = async ({ parent }) => {
	await parent();
	// Not awaited: the console should not wait for somebody else's server.
	const github = section(readGithubStats);
	const [usage, roles, invites, gifts, collectors, services, health] = await Promise.all([
		section(() => readUsagePeriod(DAYS)),
		section(listRoles),
		section(listEditorInvites),
		section(() => listGifts()),
		section(getCollectorOverview),
		section(getServiceStatus),
		section(getHealth)
	]);
	const now = Date.now();
	const config = dataApiStatus();
	const errors = recentErrors();
	const openInvites = mapSection(invites, (rows) =>
		rows.filter((row) => !row.usedAt && !row.revokedAt && row.expiresAt > now)
	);

	const findings = attention({
		now,
		config,
		services,
		server: mapSection(health, ({ host }) => ({
			cpuPercent: host?.cpuPercent ?? null,
			memoryPercent: host?.memory?.percent ?? null,
			memoryFree: host?.memory?.availableBytes ?? null,
			diskPercent: host?.disk?.percent ?? null,
			diskFree: host?.disk?.freeBytes ?? null
		})),
		collectors: mapSection(collectors, ({ accounts, unassigned, runs }) => {
			const run = runs.find((row) => row.finishedAt !== null);
			return {
				accounts: accounts.map(({ name, healthy, slotsUsed, status }) => ({
					name,
					healthy,
					slotsUsed,
					slotLimit: status?.slotLimit ?? null,
					reportedAt: status ? status.updatedAt * 1000 : null,
					lastError: status?.lastError ?? null,
					notJoined: status?.sourcesMissing ?? 0
				})),
				unassigned,
				lastRun: run
					? { failed: run.failed ?? 0, done: run.done ?? 0, at: run.finishedAt! * 1000 }
					: null
			};
		}),
		invites: mapSection(openInvites, (rows) =>
			rows.map((row) => ({
				name: row.username ? `@${row.username}` : String(row.telegramId),
				expiresAt: row.expiresAt
			}))
		),
		gifts,
		errors: errors.map(({ at }) => at)
	});

	return {
		checkedAt: now,
		days: DAYS,
		findings,
		usage: mapSection(usage, ({ total, uniqueUsers, series, byKind, before }) => ({
			total,
			uniqueUsers,
			series,
			byKind,
			before
		})),
		roles: mapSection(roles, (rows) => ({
			admins: rows.filter((row) => row.role === 'admin').length,
			editors: rows.filter((row) => row.role === 'editor').length
		})),
		invites: mapSection(openInvites, (rows) => ({ open: rows.length })),
		gifts: mapSection(gifts, (rows) => ({
			codes: rows.length,
			active: rows.filter((gift) => giftStatus(gift, now) === 'active').length,
			claims: rows.reduce((sum, gift) => sum + gift.uses, 0)
		})),
		collectors: mapSection(collectors, ({ accounts }) => ({
			accounts: accounts.length,
			healthy: accounts.filter((account) => account.healthy).length,
			// Only accounts that reported both figures, so used and limit belong together.
			slots: accounts.reduce(
				(sum, { slotsUsed, status }) =>
					slotsUsed === null || !status?.slotLimit
						? sum
						: { used: sum.used + slotsUsed, limit: sum.limit + status.slotLimit },
				{ used: 0, limit: 0 }
			),
			posts: accounts.reduce((sum, account) => sum + account.posts30d, 0)
		})),
		services,
		health: mapSection(health, ({ dbPretty, connections, host }) => ({
			dbPretty,
			connections,
			cpuPercent: host?.cpuPercent ?? null,
			memoryPercent: host?.memory?.percent ?? null,
			diskPercent: host?.disk?.percent ?? null
		})),
		errors: errors.slice(0, 5),
		catalog: { channels: CHANNELS.length, projects: PROJECTS.length, docs: DOCS.length },
		github
	};
};
