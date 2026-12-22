// Builds the coding batches for the qualitative stage from the stratified
// samples produced by pipeline.ts and mnchat.ts.
//
//   bun run make_batches.ts
//
// Reads samples from the cache and writes JSONL batches to
// /home/nyx/.cache/mn-tp/coding/. Each batch line carries a stable id, the
// camp, date, detected language and the post text.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const CACHE = '/home/nyx/.cache/mn-tp';
const OUT = `${CACHE}/coding`;
mkdirSync(OUT, { recursive: true });

const CAMPS = ['RU_OFFICIAL', 'RU_FRONTIER', 'UA_OFFICIAL', 'UA_MEDIA', 'RU_INDEP'];
const PER_YEAR = 60;

function readJsonl(path: string): Record<string, unknown>[] {
	return readFileSync(path, 'utf8')
		.split('\n')
		.filter(Boolean)
		.map((l) => JSON.parse(l));
}

function spread<T>(items: T[], k: number): T[] {
	if (items.length <= k) return items;
	const out: T[] = [];
	for (let i = 0; i < k; i++) out.push(items[Math.floor((i * items.length) / k)]);
	return out;
}

const all: Record<string, Record<string, unknown>[]> = {};
for (const camp of CAMPS) {
	const rows: Record<string, unknown>[] = [];
	for (const year of ['2022', '2026']) {
		let items: Record<string, unknown>[] = [];
		try {
			items = readJsonl(`${CACHE}/agg-${camp}/samples/${camp}-${year}.jsonl`);
		} catch {
			continue;
		}
		spread(items, PER_YEAR).forEach((r, i) => {
			rows.push({ id: `${camp}-${year}-${String(i).padStart(3, '0')}`, camp, year, ...r });
		});
	}
	all[camp] = rows;
	writeFileSync(`${OUT}/${camp}.jsonl`, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
	console.error(`${camp}: ${rows.length}`);
}

// shared set for inter-coder agreement: 12 per camp
const shared: Record<string, unknown>[] = [];
for (const camp of CAMPS) {
	spread(all[camp], 12).forEach((r, i) => shared.push({ id: `SHARED-${camp}-${i}`, ...r }));
}
writeFileSync(`${OUT}/SHARED.jsonl`, shared.map((r) => JSON.stringify(r)).join('\n') + '\n');
console.error(`shared: ${shared.length}`);

// MNChat war messages, spread over the four months
const mn: Record<string, unknown>[] = [];
const months = ['2026-09', '2026-10', '2026-11', '2026-12'];
for (const m of months) {
	let items: Record<string, unknown>[] = [];
	try {
		items = readJsonl(`${CACHE}/mnchat/samples/mnchat-${m}.jsonl`);
	} catch {
		continue;
	}
	spread(items, 25).forEach((r, i) =>
		mn.push({ id: `MN-${m}-${String(i).padStart(3, '0')}`, camp: 'MNCHAT', month: m, ...r })
	);
}
writeFileSync(`${OUT}/MNCHAT.jsonl`, mn.map((r) => JSON.stringify(r)).join('\n') + '\n');
console.error(`mnchat: ${mn.length}`);

// MNChat threads for a qualitative memo, not per-post coding
const threads = readJsonl(`${CACHE}/mnchat/samples/mnchat-threads.jsonl`);
writeFileSync(
	`${OUT}/MNCHAT-threads.jsonl`,
	spread(threads, 40)
		.map((r) => JSON.stringify(r))
		.join('\n') + '\n'
);
console.error(`threads: 40`);
