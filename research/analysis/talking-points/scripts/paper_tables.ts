// Generates the descriptive LaTeX tables: the channel panel, the MNChat
// activity table and the concept definitions.

import { readFileSync, writeFileSync } from 'node:fs';
import { CONCEPTS } from './concepts';

const CACHE = '/home/nyx/.cache/mn-tp';
const TABLES = new URL('../tables/', import.meta.url).pathname;

function csv(path: string): Record<string, string>[] {
	const [head, ...rows] = readFileSync(path, 'utf8').trim().split('\n');
	const keys = head.split(',');
	return rows.map((r) => {
		// values may contain commas inside quotes; these files are simple except titles,
		// which we do not use, so a plain split on the first fields is enough
		const parts = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g)!.filter((x) => x !== '');
		const vals = parts.map((p) => p.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'));
		return Object.fromEntries(keys.map((k, i) => [k, vals[i] ?? '']));
	});
}

function esc(s: string): string {
	return s.replace(/[\\{}$&#^_%~]/g, (m) => `\\${m}`);
}

// ---- panel table ----
const panel = readFileSync(`${new URL('../panel.tsv', import.meta.url).pathname}`, 'utf8')
	.split('\n')
	.slice(1)
	.filter(Boolean)
	.map((l) => l.split('\t'));
const meta = new Map(csv(`${CACHE}/panel_meta.csv`).map((r) => [r.username, r]));
const ch = new Map(csv(`${CACHE}/agg-UA_MEDIA/channels.csv`).map((r) => [r.username, r]));
// channels.csv is per-camp; merge all
for (const camp of ['RU_OFFICIAL', 'RU_FRONTIER', 'UA_OFFICIAL', 'UA_MEDIA', 'RU_INDEP']) {
	for (const r of csv(`${CACHE}/agg-${camp}/channels.csv`)) ch.set(r.username, r);
}

const CAMP_LABEL: Record<string, string> = {
	RU_OFFICIAL: 'Russian official',
	RU_FRONTIER: 'Russian-aligned frontier',
	UA_OFFICIAL: 'Ukrainian official',
	UA_MEDIA: 'Ukrainian media',
	RU_INDEP: 'Russian independent'
};

const panelRows: string[] = [];
for (const camp of ['RU_OFFICIAL', 'RU_FRONTIER', 'UA_OFFICIAL', 'UA_MEDIA', 'RU_INDEP']) {
	panelRows.push(`\\textbf{${CAMP_LABEL[camp]}} & & & & \\\\`);
	for (const [username, c, role] of panel.filter((p) => p[1] === camp).sort()) {
		const m = meta.get(username);
		const s = ch.get(username);
		panelRows.push(
			`\\quad \\texttt{${esc(username)}} & ${esc(role)} & ${m ? Number(m.subscribers).toLocaleString('en-US').replace(/,/g, '{,}') : '--'} & ${s ? Number(s.posts).toLocaleString('en-US').replace(/,/g, '{,}') : '--'} & ${s ? `${s.first}--${s.last}` : '--'} \\\\`
		);
	}
	panelRows.push('\\addlinespace');
}

writeFileSync(
	`${TABLES}panel.tex`,
	`\\begin{longtable}{lp{3.0cm}rrl}
\\caption{The 52-channel panel. Subscribers and posts are from the production metadata at the end of the observation period.}\\label{tab:panel}\\\\
\\toprule
Channel & Role & Subscribers & Posts & Period \\\\
\\midrule
\\endfirsthead
\\toprule
Channel & Role & Subscribers & Posts & Period \\\\
\\midrule
\\endhead
\\scriptsize
${panelRows.join('\n')}
\\bottomrule
\\end{longtable}
`
);

// ---- MNChat table ----
const mn = JSON.parse(readFileSync(`${CACHE}/mnchat/summary.json`, 'utf8'));
const months = Object.keys(mn.months).sort();
const mnRows = months
	.map((m) => {
		const v = mn.months[m];
		const tot = v.total;
		const p = (x: number) => ((100 * x) / tot).toFixed(1);
		return `${m} & ${tot.toLocaleString('en-US').replace(/,/g, '{,}')} & ${v.war.toLocaleString('en-US').replace(/,/g, '{,}')} & ${p(v.war)} & ${p(v.lang.de ?? 0)} & ${p(v.lang.en ?? 0)} & ${p(v.lang.ru ?? 0)} & ${p(v.lang.und ?? 0)} \\\\`;
	})
	.join('\n');
writeFileSync(
	`${TABLES}mnchat.tex`,
	`\\begin{table}[H]
\\centering
\\caption{MNChat activity by month (\\%). Language is the heuristic script classifier.}\\label{tab:mnchat}
\\begin{tabular}{lrrrrrrr}
\\toprule
Month & Messages & War & War (\\%) & German & English & Russian & Other \\\\
\\midrule
${mnRows}
\\bottomrule
\\end{tabular}
\\end{table}
`
);

// ---- concept definitions ----
const byTheme = new Map<string, typeof CONCEPTS>();
for (const c of CONCEPTS) {
	const l = byTheme.get(c.theme) ?? [];
	l.push(c);
	byTheme.set(c.theme, l);
}
const defRows = [...byTheme.entries()]
	.flatMap(([theme, list]) => [
		`\\textbf{${esc(theme)}} & & \\\\`,
		...list.map((c) => `\\quad ${esc(c.id)} & ${esc(c.label)} & ${esc(c.theme)} \\\\`)
	])
	.join('\n');
writeFileSync(
	`${TABLES}concept_defs.tex`,
	`\\begin{longtable}{lp{7.2cm}l}
\\caption{Talking-point concepts used in the quantitative layer. Matching is by multilingual stems; a match records that the topic is raised, not that it is endorsed.}\\label{tab:conceptdefs}\\\\
\\toprule
Id & Concept & Theme \\\\
\\midrule
\\endfirsthead
\\toprule
Id & Concept & Theme \\\\
\\midrule
\\endhead
\\scriptsize
${defRows}
\\bottomrule
\\end{longtable}
`
);
console.error('wrote panel.tex, mnchat.tex, concept_defs.tex');
