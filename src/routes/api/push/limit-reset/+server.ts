import { error, json } from '@sveltejs/kit';
import { allPushSubscriptions } from '#lib/server/dataApi.js';
import { sendPush } from '#lib/server/push.js';

export const prerender = false;

/** Cron hook: tell Pro users their rolling 24-hour quota has freed up. */
export async function POST({ request }) {
	const secret = process.env.CRON_SECRET ?? '';
	const supplied = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
	if (!secret || supplied !== secret) throw error(403, 'Cron only');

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
