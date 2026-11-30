import { error, json } from '@sveltejs/kit';
import { REACH } from '#lib/reach.js';
import { recordChannelStats } from '#lib/server/data/dataApi.js';

export const prerender = false;

/** Hourly sample of the German channel's reach. Called by the Vercel schedule. */
async function run({ request }: { request: Request }) {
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

export const GET = run;
export const POST = run;
