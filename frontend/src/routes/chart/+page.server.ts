import { hasRole } from '#lib/rights.js';
import { getChartWatermark } from '#lib/server/data/dataApi.js';

/** The configured watermark; the default when it is missing or the backend is down. */
export async function load({ locals }) {
	return {
		watermark: await getChartWatermark(),
		// Vector exports are for Max, editors and admins; PNG stays open to everyone.
		canSvgExport: hasRole(locals.viewer.role, 'max')
	};
}
