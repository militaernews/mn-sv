import { json } from '@sveltejs/kit';
import { requireCron } from '#lib/server/core/cron.js';
import { logError } from '#lib/server/core/errorLog.js';
import { recordChannelStats } from '#lib/server/data/dataApi.js';
import { fetchReach } from '#lib/server/data/reach.js';

export const prerender = false;

/** Hourly sample of every channel's live member count. Called by the Vercel schedule. */
async function run({ request }: { request: Request }) {
	requireCron(request);
	const reach = await fetchReach();
	if (!reach.live) return json({ ok: false, reason: 'Telegram unavailable' }, { status: 503 });
	const results = await Promise.allSettled(
		reach.channels
			.filter((channel) => channel.subscribers != null)
			.map((channel) =>
				recordChannelStats({
					username: channel.username,
					subscribers: channel.subscribers!,
					err: 0,
					err24: 0
				})
			)
	);
	const failed = results.filter((result) => result.status === 'rejected').length;
	if (failed) logError('stats/record', new Error(`${failed} of ${results.length} samples failed`));
	return json({ ok: failed === 0, recorded: results.length - failed, failed });
}

export const GET = run;
export const POST = run;
