/** Web Push delivery. VAPID keys stay server-side; only the public key reaches the browser. */
import { createRequire } from 'node:module';
import { deletePushSubscription, type PushSubscriptionRow } from './dataApi.js';

const require = createRequire(import.meta.url);
const webpush = require('web-push') as {
	setVapidDetails: (subject: string, publicKey: string, privateKey: string) => void;
	sendNotification: (
		subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
		payload: string
	) => Promise<unknown>;
};

const publicKey = process.env.VAPID_PUBLIC_KEY ?? '';
const privateKey = process.env.VAPID_PRIVATE_KEY ?? '';
const subject = process.env.VAPID_SUBJECT || 'mailto:admin@example.com';

export const pushConfigured = Boolean(publicKey && privateKey);
if (pushConfigured) webpush.setVapidDetails(subject, publicKey, privateKey);

export interface PushPayload {
	title: string;
	body: string;
	url?: string;
}

export async function sendPush(
	userId: string,
	subscription: PushSubscriptionRow,
	payload: PushPayload
): Promise<boolean> {
	if (!pushConfigured) return false;
	try {
		await webpush.sendNotification(
			{
				endpoint: subscription.endpoint,
				keys: { p256dh: subscription.p256dh, auth: subscription.auth }
			},
			JSON.stringify({ ...payload, url: payload.url ?? '/profile' })
		);
		return true;
	} catch (err) {
		const status = (err as { statusCode?: number }).statusCode;
		if (status === 404 || status === 410) {
			await deletePushSubscription(userId, subscription.endpoint).catch(() => undefined);
		}
		console.error('Push delivery failed:', status ?? err);
		return false;
	}
}
