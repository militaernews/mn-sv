import { sourceFilters } from '#lib/admin/collectors.js';
import {
	actionFail,
	actionOk,
	adminActions,
	describeFailure,
	section
} from '#lib/server/admin/console.js';
import { parseAssign, parseMove } from '#lib/server/admin/forms.js';
import {
	assignCollectorSources,
	getCollectorOverview,
	listCollectorSources
} from '#lib/server/data/dataApi.js';
import { track } from '#lib/server/telemetry/telemetry.js';
import type { Cookies } from '@sveltejs/kit';

/** Collector accounts, their status and posts, crawl runs and the sources they follow. */
export const load = async ({ parent, url }) => {
	await parent();
	const filters = sourceFilters(url.searchParams);
	const [overview, sources] = await Promise.all([
		section(() => getCollectorOverview()),
		section(() => listCollectorSources(filters))
	]);
	return { filters, overview, sources, checkedAt: Date.now() };
};

async function move(
	request: Request,
	cookies: Cookies,
	value: { channelIds: number[]; apiId: number }
) {
	try {
		const { moved } = await assignCollectorSources(value.channelIds, value.apiId);
		await track(request, cookies, 'collector_assign', String(value.apiId), {
			sources: value.channelIds.length,
			moved
		}).catch(() => {});
		return actionOk('adminCollectorsMoved', String(moved));
	} catch (err) {
		return actionFail(502, 'adminCollectorsMoveFailed', describeFailure(err));
	}
}

export const actions = adminActions({
	/** Bulk move of the checked sources. */
	assign: async ({ request, cookies }) => {
		const parsed = parseAssign(await request.formData());
		if (!parsed.ok) return actionFail(400, parsed.message);
		return move(request, cookies, parsed.value);
	},
	/** One row's account change. */
	move: async ({ request, cookies }) => {
		const parsed = parseMove(await request.formData());
		if (!parsed.ok) return actionFail(400, parsed.message);
		return move(request, cookies, parsed.value);
	}
});
