import { getChartWatermark } from '#lib/server/data/dataApi.js';

/** The configured watermark; the default when it is missing or the backend is down. */
export async function load() {
	return { watermark: await getChartWatermark() };
}
