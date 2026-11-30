/** Web Push delivery. VAPID keys stay server-side; only the public key reaches the browser. */
import { deletePushSubscription, type PushSubscriptionRow } from '../data/dataApi.js';
import { logError } from '#lib/server/core/errorLog.js';

const publicKey = process.env.VAPID_PUBLIC_KEY ?? '';
const privateKey = process.env.VAPID_PRIVATE_KEY ?? '';
const subject = process.env.VAPID_SUBJECT || 'mailto:admin@example.com';

export const pushConfigured = Boolean(publicKey && privateKey);

type WebPush = typeof import('web-push');
let loaded: WebPush | null = null;

/** Loaded on first send: an unavailable module must never break page loads. */
async function webpush(): Promise<WebPush | null> {
	if (!pushConfigured) return null;
	try {
		loaded ??= await import('web-push');
		return loaded;
	} catch (error) {
		logError('Web Push unavailable', error);
		return null;
	}
}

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
	const wp = await webpush();
	if (!wp) return false;
	try {
		wp.setVapidDetails(subject, publicKey, privateKey);
		await wp.sendNotification(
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
		logError('Push delivery failed', status ?? err);
		return false;
	}
}
