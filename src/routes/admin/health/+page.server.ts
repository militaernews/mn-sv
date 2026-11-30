import { requireAdmin } from '#lib/server/admin.js';
import { getHealth } from '#lib/server/dataApi.js';
import { formatBytes, s3Usage } from '#lib/server/health.js';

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
			}))
		},
		storage
	};
};
