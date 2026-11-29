/** Calls the server-side data API. Only a URL is needed on Vercel - no DATABASE_URL. */
import { createHmac } from 'node:crypto';

function base(): string {
	return process.env.MN_DATA_API_URL || '';
}

function token(): string {
	return process.env.TELEGRAM_BOT_TOKEN ?? '';
}

async function call(path: string, init: RequestInit = {}) {
	if (!base()) throw new Error('MN_DATA_API_URL is not configured');
	const response = await fetch(`${base()}${path}`, {
		...init,
		headers: {
			'content-type': 'application/json',
			authorization: `Bearer ${token()}`,
			...(init.headers ?? {})
		}
	});
	if (!response.ok) throw new Error(`Data API error: ${response.status}`);
	return response.json();
}

export interface UsageRow {
	uid: number;
	used: number[];
	exported: number[];
}

export interface ReferralRow {
	referrer: number;
	invited: number;
	converted: boolean;
}

export async function getUsage(uid: number): Promise<UsageRow> {
	if (!base()) return { uid, used: [], exported: [] };
	const data = (await call(`/usage?uid=${uid}`)) as { used: number };
	return { uid, used: Array(data.used).fill(Date.now()), exported: [] };
}

export async function addUsage(uid: number, kind: 'use' | 'export', at: number): Promise<void> {
	if (!base()) return;
	await call('/usage', {
		method: 'POST',
		body: JSON.stringify({ uid, at, kind })
	});
}

export async function getReferrals(referrer: number): Promise<ReferralRow[]> {
	if (!base()) return [];
	const data = (await call(`/referrals?uid=${referrer}`)) as {
		invited: number;
		converted: number;
	};
	return Array.from({ length: data.invited }, (_, index) => ({
		referrer,
		invited: index,
		converted: index < data.converted
	}));
}

export async function putReferral(row: ReferralRow): Promise<void> {
	if (!base()) return;
	const path = row.converted ? '/referral/convert' : '/referral/invite';
	await call(path, {
		method: 'POST',
		body: JSON.stringify({
			referrer: row.referrer,
			...(row.converted ? { buyer: row.invited } : { visitor: row.invited })
		})
	});
}
