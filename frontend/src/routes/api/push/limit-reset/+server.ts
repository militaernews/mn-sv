import { error, json } from '@sveltejs/kit';
import { allPushSubscriptions } from '#lib/server/data/dataApi.js';
import { cronSlot } from '#lib/server/core/cron.js';
import { sendPush } from '#lib/server/push/push.js';

export const prerender = false;

/** Daily reminder that the rolling Pro quota freed up. The schedule fires hourly. */
async function run({ request }: { request: Request }) {
	const secret = process.env.CRON_SECRET ?? '';
	const supplied = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
	if (!secret || supplied !== secret) throw error(403, 'Cron only');
	if (!cronSlot(6)) return json({ skipped: true, reason: 'not the 06:00 UTC slot' });

	const subscriptions = (await allPushSubscriptions()).filter((row) => row.plan === 'pro');
	let sent = 0;
	for (const subscription of subscriptions) {
		const ok = await sendPush(subscription.userId ?? '', subscription, {
			title: 'Daily limit reset',
			body: 'Your app opens are available again.',
			url: '/profile'
		});
		if (ok) sent++;
	}
	return json({ sent, total: subscriptions.length });
}

export const GET = run;
export const POST = run;
