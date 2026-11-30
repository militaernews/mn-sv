import { error, json } from '@sveltejs/kit';
import { REACH } from '#lib/reach.js';
import { recordChannelStats } from '#lib/server/dataApi.js';

export const prerender = false;

/** Hourly sample of the German channel's reach. Called by the cron job. */
export async function POST({ request }) {
	const secret = process.env.CRON_SECRET ?? '';
	const supplied = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
	if (!secret || supplied !== secret) throw error(403, 'Cron only');
	await recordChannelStats({
		username: 'MilitaerNews',
		subscribers: REACH.subscribers,
		err: REACH.err,
		err24: REACH.err24
	});
	return json({ ok: true });
}
