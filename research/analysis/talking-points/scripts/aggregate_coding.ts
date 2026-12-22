// Aggregates the qualitative coding batches: code and stance distribution per
// camp, inter-coder agreement on the shared set, and LaTeX tables.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const OUT = '/home/nyx/.cache/mn-tp/coding';
const TABLES = new URL('../tables/', import.meta.url).pathname;
const CAMP_DIR = '/home/nyx/mn-sv/research/analysis/talking-points/coding';

const CAMPS = ['RU_OFFICIAL', 'RU_FRONTIER', 'UA_OFFICIAL', 'UA_MEDIA', 'RU_INDEP', 'MNCHAT'];
const LABEL: Record<string, string> = {
	RU_OFFICIAL: 'RU-off',
	RU_FRONTIER: 'RU-fr',
	UA_OFFICIAL: 'UA-off',
	UA_MEDIA: 'UA-med',
	RU_INDEP: 'RU-ind',
	MNCHAT: 'MNChat'
};

type Coded = {
	id: string;
	code: string;
	stance: string;
	target: string;
	secondary: string | null;
	note: string;
	quote: string;
};

function readCoded(name: string): Coded[] {
	const path = `${CAMP_DIR}/${name}.jsonl`;
	if (!existsSync(path)) return [];
	return readFileSync(path, 'utf8')
		.split('\n')
		.filter(Boolean)
		.map((l) => JSON.parse(l));
}

const coded = new Map<string, Coded[]>();
for (const c of CAMPS) coded.set(c, readCoded(c));

const CODES = [
	'J1',
	'J2',
	'J3',
	'J4',
	'J5',
	'J6',
	'C1',
	'C2',
	'C3',
	'C4',
	'C5',
	'C6',
	'C7',
	'P1',
	'P2',
	'P3',
	'P4',
	'P5',
	'P6',
	'P7',
	'P8',
	'S1',
	'S2',
	'S3',
	'S4',
	'S5',
	'O'
];
const STANCES = ['endorse', 'contest', 'report', 'mobilize'];

function dist(items: Coded[], field: 'code' | 'stance' | 'target'): Map<string, number> {
	const m = new Map<string, number>();
	for (const i of items) m.set(i[field], (m.get(i[field]) ?? 0) + 1);
	return m;
}

// Cohen's kappa
function kappa(a: string[], b: string[]): number {
	const n = a.length;
	if (!n || n !== b.length) return NaN;
	const po = a.filter((x, i) => x === b[i]).length / n;
	const ca = new Map<string, number>();
	const cb = new Map<string, number>();
	for (let i = 0; i < n; i++) {
		ca.set(a[i], (ca.get(a[i]) ?? 0) + 1);
		cb.set(b[i], (cb.get(b[i]) ?? 0) + 1);
	}
	let pe = 0;
	for (const [k, v] of ca) pe += (v / n) * ((cb.get(k) ?? 0) / n);
	return (po - pe) / (1 - pe);
}

const sharedA = readCoded('SHARED_A');
const sharedD = readCoded('SHARED_D');
const sharedIds = sharedA.map((x) => x.id).filter((id) => sharedD.some((y) => y.id === id));
const mapD = new Map(sharedD.map((x) => [x.id, x]));
const mapA = new Map(sharedA.map((x) => [x.id, x]));
const ka = sharedIds.map((id) => mapA.get(id)!.code);
const kb = sharedIds.map((id) => mapD.get(id)!.code);
const sa = sharedIds.map((id) => mapA.get(id)!.stance);
const sb = sharedIds.map((id) => mapD.get(id)!.stance);
const kappaCode = kappa(ka, kb);
const kappaStance = kappa(sa, sb);

const summary: Record<string, unknown> = {
	n: Object.fromEntries([...coded].map(([k, v]) => [k, v.length])),
	code: Object.fromEntries([...coded].map(([k, v]) => [k, Object.fromEntries(dist(v, 'code'))])),
	stance: Object.fromEntries(
		[...coded].map(([k, v]) => [k, Object.fromEntries(dist(v, 'stance'))])
	),
	target: Object.fromEntries(
		[...coded].map(([k, v]) => [k, Object.fromEntries(dist(v, 'target'))])
	),
	kappa: { n: sharedIds.length, code: kappaCode, stance: kappaStance },
	examples: Object.fromEntries(
		[...coded].map(([k, v]) => [
			k,
			Object.fromEntries(
				CODES.map((c) => [
					c,
					v
						.filter((x) => x.code === c)
						.slice(0, 3)
						.map((x) => ({ quote: x.quote, note: x.note, stance: x.stance }))
				])
			)
		])
	)
};
writeFileSync(`${OUT}/coding_summary.json`, JSON.stringify(summary, null, 2));

function esc(s: string): string {
	return s.replace(/[\\{}$&#^_%~]/g, (m) => `\\${m}`);
}

// code x camp table (as share of coded posts, %)
{
	const rows = CODES.filter((c) => CAMPS.some((k) => (dist(coded.get(k)!, 'code').get(c) ?? 0) > 0))
		.map((c) => {
			const cells = CAMPS.map((k) => {
				const items = coded.get(k)!;
				if (!items.length) return '--';
				const n = items.filter((x) => x.code === c || x.secondary === c).length;
				return ((100 * n) / items.length).toFixed(1);
			});
			return `${c} & ${cells.join(' & ')} \\\\`;
		})
		.join('\n');
	writeFileSync(
		`${TABLES}coding_codes.tex`,
		`\\begin{table}[H]\n\\centering\n\\caption{Qualitative coding: share of coded posts carrying each code (primary or secondary, \\%).}\n\\label{tab:codingcodes}\n\\begin{tabular}{l${'r'.repeat(CAMPS.length)}}\n\\toprule\nCode & ${CAMPS.map((c) => LABEL[c]).join(' & ')} \\\\\n\\midrule\n\\scriptsize\n${rows}\n\\bottomrule\n\\end{tabular}\n\\end{table}\n`
	);
}

// stance table
{
	const rows = STANCES.map((s) => {
		const cells = CAMPS.map((k) => {
			const items = coded.get(k)!;
			if (!items.length) return '--';
			return ((100 * items.filter((x) => x.stance === s).length) / items.length).toFixed(1);
		});
		return `${s} & ${cells.join(' & ')} \\\\`;
	}).join('\n');
	writeFileSync(
		`${TABLES}coding_stance.tex`,
		`\\begin{table}[H]\n\\centering\n\\caption{Stance of coded posts (\\%).}\n\\label{tab:codingstance}\n\\begin{tabular}{l${'r'.repeat(CAMPS.length)}}\n\\toprule\nStance & ${CAMPS.map((c) => LABEL[c]).join(' & ')} \\\\\n\\midrule\n${rows}\n\\bottomrule\n\\end{tabular}\n\\end{table}\n`
	);
}

writeFileSync(
	`${OUT}/kappa.txt`,
	`shared n=${sharedIds.length}  code kappa=${kappaCode.toFixed(3)}  stance kappa=${kappaStance.toFixed(3)}\n`
);
console.error(`coded: ${[...coded].map(([k, v]) => `${k}=${v.length}`).join(' ')}`);
console.error(
	`agreement: n=${sharedIds.length} code=${kappaCode.toFixed(3)} stance=${kappaStance.toFixed(3)}`
);
