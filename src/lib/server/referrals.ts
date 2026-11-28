/** Small file-backed referral store; promoted to a database when the site gets one. */
import { readFile, writeFile } from 'node:fs/promises';

const FILE = process.env.MN_REFERRAL_FILE ?? 'data/referrals.json';

interface Row {
	invited: string[];
	converted: string[];
}
type Store = Record<string, Row>;

let cache: Store | null = null;

async function load(): Promise<Store> {
	if (cache) return cache;
	try {
		cache = JSON.parse(await readFile(FILE, 'utf8')) as Store;
	} catch {
		cache = {};
	}
	return cache;
}

async function save(store: Store) {
	cache = store;
	try {
		await writeFile(FILE, JSON.stringify(store), 'utf8');
	} catch (error) {
		console.error('Could not persist referrals:', error);
	}
}

export async function recordInvite(referrer: number, visitor: number): Promise<void> {
	if (!referrer || referrer === visitor) return;
	const store = await load();
	const key = String(referrer);
	const row = store[key] ?? { invited: [], converted: [] };
	const id = String(visitor);
	if (!row.invited.includes(id)) {
		row.invited.push(id);
		await save({ ...store, [key]: row });
	}
}

export async function recordConversion(referrer: number, buyer: number): Promise<void> {
	if (!referrer || referrer === buyer) return;
	const store = await load();
	const key = String(referrer);
	const row = store[key] ?? { invited: [], converted: [] };
	const id = String(buyer);
	if (!row.converted.includes(id)) {
		row.converted.push(id);
		await save({ ...store, [key]: row });
	}
}

export async function referralStats(referrer: number) {
	const store = await load();
	const row = store[String(referrer)] ?? { invited: [], converted: [] };
	return { invited: row.invited.length, converted: row.converted.length };
}
