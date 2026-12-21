// Convert the numeric bibliographies of the mn-papers to Harvard author-year
// labels understood by natbib: \bibitem{key} -> \bibitem[Short(Year)]{key},
// entries sorted alphabetically. The label is used only by \cite; the printed
// list keeps the full entry (see the \NAT@biblabel patch in mn-papers.sty).
//   bun tools/harvard.ts research/*.tex
import { readFileSync, writeFileSync } from "node:fs";

const files = process.argv.slice(2);

const CAP = "\\p{Lu}";
const WORD = `[${CAP}][\\p{L}'’\\-]+`;

function firstSurname(seg: string): string {
	const surnameFirst = seg.match(new RegExp(`^(${WORD}),`, "u"));
	if (surnameFirst) return surnameFirst[1];
	const initialsFirst = seg.match(new RegExp(`^(?:${CAP}\\.\\s*)+(${WORD})`, "u"));
	if (initialsFirst) return initialsFirst[1];
	const org = seg.match(new RegExp(`^(${WORD}(?:\\s+${WORD})?)`, "u"));
	return org ? org[1] : seg.split(/\s+/)[0];
}

function secondSurname(seg: string): string | null {
	let m = seg.match(new RegExp(`\\\\?&\\s*(${WORD})`, "u"));
	if (m) return m[1];
	m = seg.match(new RegExp(`\\band\\s+(${WORD})`, "u"));
	if (m) return m[1];
	const parts = seg.split(/,\s*/);
	for (let i = 2; i < parts.length; i++) {
		const w = parts[i].match(new RegExp(`^(${WORD})`, "u"));
		if (w && !/^[A-Z]\.$/.test(w[1])) return w[1];
	}
	// initials-first second author: "W. A. Burkhard, R. M. Keller"
	const second = parts[1]?.match(new RegExp(`^(?:${CAP}\\.\\s*)+(${WORD})`, "u"));
	if (second) return second[1];
	return null;
}

function authorCount(seg: string): number {
	if (/et al/i.test(seg)) return 9;
	const amps = (seg.match(/&|\band\b/g) ?? []).length;
	if (amps > 0) return amps + 1;
	const commas = (seg.match(/,/g) ?? []).length;
	if (new RegExp(`^(?:${CAP}\\.\\s*)+`, "u").test(seg)) return commas + 1;
	return Math.max(1, Math.ceil((commas + 1) / 2));
}

function labelFor(body: string): { label: string; sortKey: string } {
	const t = body.replace(/\s+/g, " ").trim();
	const clean = t.replace(/arXiv:\S+/g, "");
	const ym = clean.match(/\((?:19|20)\d{2}[a-z]?\)/);
	const years = clean.match(/\b(?:19|20)\d{2}\b/g);
	const year = ym ? ym[0].slice(1, 5) : years ? years[years.length - 1] : "n.d.";
	let seg: string;
	if (ym) seg = clean.slice(0, ym.index);
	else {
		const cut = clean.indexOf("\\emph{");
		seg = cut > 0 ? clean.slice(0, cut) : clean.split(/\.\s/)[0];
	}
	seg = seg.replace(/[.,;\s]+$/, "").trim();
	const s1 = firstSurname(seg);
	const n = authorCount(seg);
	let label: string;
	if (n >= 3) label = `${s1} et al.(${year})`;
	else if (n === 2) {
		const s2 = secondSurname(seg);
		label = s2 ? `${s1} \\& ${s2}(${year})` : `${s1} et al.(${year})`;
	} else label = `${s1}(${year})`;
	const sortKey = s1
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase();
	return { label, sortKey };
}

const OVERRIDES: Record<string, string> = {
	boyd: "Boyd \\& Crawford(2012)",
	delvicario: "Del Vicario et al.(2016)",
	vMierlo: "van Mierlo(2014)",
	crag: "Yan et al.(2024)",
};

let changed = 0;
for (const file of files) {
	const text = readFileSync(file, "utf8");
	const start = text.indexOf("\\begin{thebibliography}");
	if (start < 0) {
		console.log(`${file}: no bibliography, skipped`);
		continue;
	}
	const bodyStart = text.indexOf("\n", start) + 1;
	const end = text.indexOf("\\end{thebibliography}", bodyStart);
	if (end < 0) throw new Error(`${file}: unterminated bibliography`);
	const pre = text.slice(0, bodyStart);
	const post = text.slice(end);
	const inner = text.slice(bodyStart, end);
	const chunks = inner.split(/\\bibitem(?:\[[^\]]*\])?\{/).filter((c) => c.trim());
	const entries = chunks.map((chunk) => {
		const close = chunk.indexOf("}");
		const key = chunk.slice(0, close).trim();
		const body = chunk.slice(close + 1).trim();
		const parsed = labelFor(body);
		return { key, body, ...parsed, label: OVERRIDES[key] ?? parsed.label };
	});
	const seen = new Set<string>();
	for (const e of entries) {
		if (seen.has(e.key)) console.log(`  duplicate key in ${file}: ${e.key}`);
		seen.add(e.key);
	}
	entries.sort((a, b) =>
		a.sortKey === b.sortKey ? a.label.localeCompare(b.label) : a.sortKey.localeCompare(b.sortKey),
	);
	const out = entries.map((e) => `\\bibitem[${e.label}]{${e.key}}\n${e.body}\n`).join("\n");
	writeFileSync(file, pre + out + post);
	console.log(`${file}: ${entries.length} entries`);
	for (const e of entries) console.log(`  ${e.label.padEnd(34)} ${e.key}`);
	changed++;
}
console.log(`${changed} files converted`);
