import { requireAdmin } from '#lib/server/billing/admin.js';
import { dataApiStatus, getHealth } from '#lib/server/data/dataApi.js';
import { formatBytes, s3Usage } from '#lib/server/data/health.js';

export const prerender = false;

export const load = async ({ request, cookies }) => {
	requireAdmin(request, cookies);
	const [health, storage] = await Promise.all([getHealth(), s3Usage()]);
	return {
		db: health && {
			bytes: health.dbBytes,
			pretty: health.dbPretty,
			version: health.postgresVersion.split(',')[0],
			connections: health.connections,
			tables: health.tables.map(([name, bytes]) => ({
				name,
				bytes,
				pretty: formatBytes(bytes)
			})),
			at: health.at,
			host: {
				cpuPercent: health.host.cpuPercent,
				uptimeSeconds: health.host.uptimeSeconds,
				memory: health.host.memory && {
					...health.host.memory,
					pretty: formatBytes(health.host.memory.availableBytes)
				},
				disk: health.host.disk && {
					...health.host.disk,
					pretty: formatBytes(health.host.disk.freeBytes)
				}
			}
		},
		storage,
		dataApi: dataApiStatus()
	};
};
