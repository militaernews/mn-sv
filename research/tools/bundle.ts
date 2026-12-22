// Compose a -site bundle from its component papers: keep the bundle's own
// front matter, append the bodies of the components in order, and merge their
// bibliographies (deduplicated by key, first occurrence wins).
//   bun tools/bundle.ts audience-site.tex audience.tex newsmix.tex
import { readFileSync, writeFileSync } from 'node:fs';

const [bundleFile, ...components] = process.argv.slice(2);

const frontMatter = (text: string) => {
	const i = text.indexOf('\\section{');
	return i >= 0 ? text.slice(0, i) : text;
};

const body = (text: string) => {
	const i = text.indexOf('\\section{');
	const start = i >= 0 ? i : 0;
	let end = text.indexOf('\\begin{thebibliography}');
	if (end < 0) end = text.indexOf('\\end{document}');
	return text.slice(start, end < 0 ? undefined : end).trim() + '\n';
};

const bibitems = (text: string) => {
	const i = text.indexOf('\\begin{thebibliography}');
	if (i < 0) return [];
	const j = text.indexOf('\\end{thebibliography}');
	const inner = text.slice(text.indexOf('\n', i) + 1, j);
	return inner
		.split(/(?=\\bibitem)/)
		.map((s) => s.trim())
		.filter(Boolean);
};

const key = (item: string) => item.match(/\\bibitem(?:\[[^\]]*\])?\{([^}]+)\}/)?.[1];

const bundle = readFileSync(bundleFile, 'utf8');
const parts = components.map((f) => readFileSync(f, 'utf8'));
const seen = new Set<string>();
const items: string[] = [];
for (const part of parts) {
	for (const item of bibitems(part)) {
		const k = key(item);
		if (k && seen.has(k)) continue;
		if (k) seen.add(k);
		items.push(item);
	}
}
const out =
	frontMatter(bundle) +
	parts.map(body).join('\n') +
	'\n\\begin{thebibliography}{99}\n' +
	items.join('\n\n') +
	'\n\\end{thebibliography}\n\n\\end{document}\n';
writeFileSync(bundleFile, out);
console.log(
	`${bundleFile}: ${components.length} components, ${items.length} references, ${out.split('\n').length} lines`
);
