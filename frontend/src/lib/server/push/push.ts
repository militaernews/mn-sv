/** Web Push delivery. VAPID keys stay server-side; only the public key reaches the browser. */
import { deletePushSubscription, type PushSubscriptionRow } from '../data/dataApi.js';
import { logError } from '#lib/server/core/errorLog.js';

const publicKey = () => process.env.VAPID_PUBLIC_KEY ?? '';
const privateKey = () => process.env.VAPID_PRIVATE_KEY ?? '';
const subject = () => process.env.VAPID_SUBJECT || 'mailto:admin@example.com';

export const pushConfigured = Boolean(publicKey() && privateKey());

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

/** Hosts of the browsers' push services. The server posts to a subscription's
 * endpoint, so any other URL would let a visitor make it call arbitrary hosts. */
const PUSH_HOSTS = [
	'fcm.googleapis.com',
	'android.googleapis.com',
	'updates.push.services.mozilla.com',
	'push.services.mozilla.com',
	'web.push.apple.com',
	'.push.apple.com',
	'.notify.windows.com'
];
const PUSH_KEY = /^[A-Za-z0-9_-]{16,128}={0,2}$/;

/** Whether `endpoint` is an https URL of a known browser push service. */
export function isPushEndpoint(endpoint: string): boolean {
	if (endpoint.length > 2_048) return false;
	let url: URL;
	try {
		url = new URL(endpoint);
	} catch {
		return false;
	}
	if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
	const host = url.hostname.toLowerCase();
	return PUSH_HOSTS.some((allowed) =>
		allowed.startsWith('.') ? host.endsWith(allowed) : host === allowed
	);
}

/** Whether a subscription's endpoint and keys look like a real browser subscription. */
export function isPushSubscription(subscription: {
	endpoint: string;
	p256dh: string;
	auth: string;
}): boolean {
	return (
		isPushEndpoint(subscription.endpoint) &&
		PUSH_KEY.test(subscription.p256dh) &&
		PUSH_KEY.test(subscription.auth)
	);
}

export interface PushPayload {
	title: string;
	body: string;
	url?: string;
}

/** The one push sent now: a confirmation when a browser turns notifications on. */
export function pushWelcome(plan: string): PushPayload {
	return plan === 'pro'
		? {
				title: 'Notifications enabled',
				body: 'You will get the daily reminder for Pro about your daily limit.',
				url: '/profile'
			}
		: {
				title: 'Notifications enabled',
				body: 'Notifications are on. So far the only message is the daily reminder for Pro; there is nothing to send for your plan.',
				url: '/profile'
			};
}

/** The only scheduled push: a daily note about the rolling Pro limit. */
export const LIMIT_RESET_PAYLOAD: PushPayload = {
	title: 'Pro daily limit reminder',
	body: 'Each use frees up 24 hours after it was made. Your profile shows what is left.',
	url: '/profile'
};

/** Only Pro subscriptions receive the daily limit reminder; Max, editors and admins are unlimited. */
export function limitResetRecipients(rows: PushSubscriptionRow[]): PushSubscriptionRow[] {
	return rows.filter((row) => row.plan === 'pro');
}

type PushDependencies = {
	webpush?: WebPush | null;
	removeSubscription?: (userId: string, endpoint: string) => Promise<void>;
};

export async function sendPush(
	userId: string,
	subscription: PushSubscriptionRow,
	payload: PushPayload,
	dependencies: PushDependencies = {}
): Promise<boolean> {
	if (!isPushEndpoint(subscription.endpoint)) return false;
	const wp = dependencies.webpush === undefined ? await webpush() : dependencies.webpush;
	if (!wp) return false;
	try {
		wp.setVapidDetails(subject(), publicKey(), privateKey());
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
			const remove = dependencies.removeSubscription ?? deletePushSubscription;
			await remove(userId, subscription.endpoint).catch(() => undefined);
		}
		logError('Push delivery failed', status ?? err);
		return false;
	}
}
