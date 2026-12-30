import { error, json } from '@sveltejs/kit';
import { readSession } from '#lib/server/auth/auth.js';
import { readAccess } from '#lib/server/auth/access.js';
import {
	deletePushSubscription,
	getPushSubscriptions,
	savePushSubscription
} from '#lib/server/data/dataApi.js';
import { isPushSubscription, pushConfigured, sendPush } from '#lib/server/push/push.js';
import { track } from '#lib/server/telemetry/telemetry.js';

export const prerender = false;

function identity(cookies: Parameters<typeof readSession>[0]): string {
	const session = readSession(cookies);
	if (!session) throw error(401, 'Sign in to enable notifications');
	return `${session.provider}:${session.sub}`;
}

export async function GET({ cookies }) {
	const userId = identity(cookies);
	const subscriptions = await getPushSubscriptions(userId);
	return json({ enabled: subscriptions.length > 0, configured: pushConfigured });
}

export async function POST({ cookies, request, url }) {
	const userId = identity(cookies);
	const body = (await request.json().catch(() => ({}))) as {
		endpoint?: string;
		keys?: { p256dh?: string; auth?: string };
	};
	const endpoint = String(body.endpoint ?? '');
	const p256dh = String(body.keys?.p256dh ?? '');
	const auth = String(body.keys?.auth ?? '');
	if (!isPushSubscription({ endpoint, p256dh, auth }))
		throw error(400, 'Invalid push subscription');
	const plan = readAccess(cookies)?.plan ?? 'free';
	await savePushSubscription(userId, { endpoint, p256dh, auth }, plan);
	void track(request, cookies, 'push_subscribe', plan).catch(() => {});
	await sendPush(
		userId,
		{ endpoint, p256dh, auth },
		{
			title: 'Notifications enabled',
			body: 'You will get the daily note for Pro when your app opens are free again.',
			url: '/profile'
		}
	);
	return json({
		ok: true,
		configured: pushConfigured,
		locale: url.searchParams.get('lang') ?? 'en'
	});
}

export async function DELETE({ cookies, request }) {
	const userId = identity(cookies);
	const endpoint = String((await request.json().catch(() => ({})))?.endpoint ?? '');
	if (!endpoint) throw error(400, 'Missing endpoint');
	await deletePushSubscription(userId, endpoint);
	void track(request, cookies, 'push_unsubscribe').catch(() => {});
	return json({ ok: true });
}
