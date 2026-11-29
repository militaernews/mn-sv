/** Shared Postgres pool for site data (usage counters and referrals). */
import postgres from 'postgres';

const url = process.env.DATABASE_URL || '';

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

/** In-memory fallback keeps local dev and tests working without a database. */
const memory = {
	usage: new Map<number, UsageRow>(),
	referrals: new Map<string, ReferralRow>()
};

const sql = url ? postgres(url, { max: 5, prepare: false }) : null;
let ready: Promise<void> | null = null;

async function init(): Promise<void> {
	if (!sql) return;
	if (!ready) {
		ready = (async () => {
			await sql`
				create table if not exists mn_usage (
					uid bigint primary key,
					used bigint[] not null default '{}',
					exported bigint[] not null default '{}'
				)
			`;
			await sql`
				create table if not exists mn_referrals (
					referrer bigint not null,
					invited bigint not null,
					converted boolean not null default false,
					primary key (referrer, invited)
				)
			`;
		})().catch((error) => {
			ready = null;
			throw error;
		});
	}
	return ready;
}

export async function getUsage(uid: number): Promise<UsageRow> {
	if (!sql) return memory.usage.get(uid) ?? { uid, used: [], exported: [] };
	await init();
	const rows = await sql<UsageRow[]>`
		select uid::bigint, used::bigint[], exported::bigint[] from mn_usage where uid = ${uid}
	`;
	return rows[0] ?? { uid, used: [], exported: [] };
}

/** Atomic update: append a timestamp to one of the rolling-window arrays. */
export async function addUsage(uid: number, kind: 'use' | 'export', at: number): Promise<void> {
	if (!sql) {
		const row = memory.usage.get(uid) ?? { uid, used: [], exported: [] };
		row[kind === 'use' ? 'used' : 'exported'].push(at);
		memory.usage.set(uid, row);
		return;
	}
	await init();
	const column = kind === 'use' ? 'used' : 'exported';
	const value = BigInt(at);
	if (column === 'used') {
		await sql`insert into mn_usage (uid, used) values (${uid}, array[${value}]::bigint[])
			on conflict (uid) do update set used = array_append(mn_usage.used, ${value})`;
	} else {
		await sql`insert into mn_usage (uid, exported) values (${uid}, array[${value}]::bigint[])
			on conflict (uid) do update set exported = array_append(mn_usage.exported, ${value})`;
	}
}

export async function getReferrals(referrer: number): Promise<ReferralRow[]> {
	if (!sql) {
		return [...memory.referrals.values()].filter((row) => row.referrer === referrer);
	}
	await init();
	return await sql<ReferralRow[]>`
		select referrer::bigint, invited::bigint, converted from mn_referrals where referrer = ${referrer}
	`;
}

export async function putReferral(row: ReferralRow): Promise<void> {
	if (!sql) {
		const key = `${row.referrer}:${row.invited}`;
		const old = memory.referrals.get(key);
		memory.referrals.set(key, { ...row, converted: old?.converted || row.converted });
		return;
	}
	await init();
	await sql`
		insert into mn_referrals (referrer, invited, converted)
		values (${row.referrer}, ${row.invited}, ${row.converted})
		on conflict (referrer, invited) do update
		set converted = mn_referrals.converted or excluded.converted
	`;
}
