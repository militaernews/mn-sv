import { usageRange } from '#lib/admin/section.js';
import { section } from '#lib/server/admin/console.js';
import { readAdminTelemetry } from '#lib/server/telemetry/telemetry.js';

export const load = async ({ parent, url }) => {
	await parent();
	const days = usageRange(url.searchParams.get('days'));
	return { days, telemetry: await section(() => readAdminTelemetry(days, { strict: true })) };
};
