import { json } from '@sveltejs/kit';
import { allPushSubscriptions } from '#lib/server/data/dataApi.js';
import { cronSlot, requireCron } from '#lib/server/core/cron.js';
import { sendPush } from '#lib/server/push/push.js';

export const prerender = false;

/** Daily reminder that the rolling Pro quota freed up. The schedule fires hourly. */
async function run({ request }: { request: Request }) {
	requireCron(request);
	if (!cronSlot(6)) return json({ skipped: true, reason: 'not the 06:00 UTC slot' });

	const subscriptions = (await allPushSubscriptions()).filter((row) => row.plan === 'pro');
	// Send in small parallel batches so a growing list stays within the function timeout.
	let sent = 0;
	for (let i = 0; i < subscriptions.length; i += 20) {
		const batch = await Promise.allSettled(
			subscriptions.slice(i, i + 20).map((subscription) =>
				sendPush(subscription.userId ?? '', subscription, {
					title: 'Daily limit reset',
					body: 'Your app opens are available again.',
					url: '/profile'
				})
			)
		);
		sent += batch.filter((result) => result.status === 'fulfilled' && result.value).length;
	}
	return json({ sent, total: subscriptions.length });
}

export const GET = run;
export const POST = run;
