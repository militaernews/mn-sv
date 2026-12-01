import { error, json } from '@sveltejs/kit';
import { isAdminRequest, isBrandRequest } from '#lib/server/auth/access.js';
import { getChartWatermark, setChartWatermark } from '#lib/server/data/dataApi.js';
import { backendConfigured } from '#lib/server/core/backend.js';
import { logError } from '#lib/server/core/errorLog.js';
import { isChartWatermark } from '#lib/brandWatermark.js';

export const prerender = false;

/** Rights for the brand editor plus the chart/geo watermark everyone with chart access reads. */
export async function GET({ request, cookies }) {
	return json({
		admin: isAdminRequest(request, cookies),
		custom: isBrandRequest(request, cookies),
		watermark: await getChartWatermark()
	});
}

/** Change the chart/geo watermark. Only for users with the brand right. */
export async function PUT({ request, cookies }) {
	if (!isBrandRequest(request, cookies)) throw error(403, 'The brand right is required');
	const body = (await request.json().catch(() => null)) as { watermark?: unknown } | null;
	if (!isChartWatermark(body?.watermark)) throw error(400, 'Invalid watermark setting');
	if (!backendConfigured()) throw error(503, 'Settings storage is not available');
	try {
		return json({ watermark: await setChartWatermark(body.watermark) });
	} catch (err) {
		logError('[brand] saving the chart watermark failed', err);
		throw error(503, 'Settings storage is not available');
	}
}
