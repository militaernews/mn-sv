// Pass 1 over the exported post corpus: volume, token frequencies, concept
// prevalence and stratified samples for qualitative coding.
//
//   bun run pipeline.ts --posts=/tmp/opencode/tp/posts.csv.gz \
//       --panel=research/analysis/talking-points/panel.tsv \
//       --out=/tmp/opencode/tp/agg [--limit=N]

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
	csvRecords,
	detectLang,
	gzChunks,
	hash,
	isWar,
	loadPanel,
	Sample,
	tokenize,
	yearOf
} from './lib';
import { matchConcepts } from './concepts';

const raw = process.argv.slice(2);
const arg = new Map<string, string>();
for (const a of raw) {
	const [k, ...v] = a.split('=');
	arg.set(k.replace(/^--/, ''), v.join('='));
}
const ROOT = new URL('../', import.meta.url).pathname;
const postsPath = arg.get('posts') ?? '/tmp/opencode/tp/posts.csv.gz';
const panelPath = arg.get('panel') ?? `${ROOT}panel.tsv`;
const out = arg.get('out') ?? '/tmp/opencode/tp/agg';
const limit = arg.has('limit') ? Number(arg.get('limit')) : Infinity;
const sampleK = arg.has('sample-k') ? Number(arg.get('sample-k')) : 300;

const onlyCamps = arg.get('camps')?.split(',').filter(Boolean);
const panel = loadPanel(panelPath).filter((p) => !onlyCamps || onlyCamps.includes(p.camp));
const campOf = new Map(panel.map((p) => [p.username, p.camp]));
const camps = [...new Set(panel.map((p) => p.camp))].sort();

type Volume = { posts: number; warPosts: number; tokens: number; warTokens: number };
const empty = (): Volume => ({ posts: 0, warPosts: 0, tokens: 0, warTokens: 0 });

const campYear = new Map<string, Volume>();
const channel = new Map<string, Volume & { camp: string; first: number; last: number }>();
const campTokens = new Map<string, Map<string, number>>();
const campLangTokens = new Map<string, Map<string, number>>();
const conceptCamp = new Map<string, Map<string, number>>();
const conceptCampYear = new Map<string, Map<string, number>>();
const conceptChannel = new Map<string, Map<string, number>>();
const samples = new Map<string, Sample>();

function bump(map: Map<string, number>, key: string, by = 1) {
	map.set(key, (map.get(key) ?? 0) + by);
}

function conceptMap(container: Map<string, Map<string, number>>, key: string) {
	let m = container.get(key);
	if (!m) {
		m = new Map();
		container.set(key, m);
	}
	return m;
}

const started = Date.now();
let n = 0;
let malformed = 0;
let header = true;
for await (const row of csvRecords(gzChunks(postsPath))) {
	if (header) {
		header = false;
		continue;
	}
	if (n >= limit) break;
	if (row.length !== 6) {
		malformed++;
		continue;
	}
	const [username, , messageId, postedAt, , text] = row;
	const posted = Number(postedAt);
	if (!campOf.has(username) || !Number.isFinite(posted) || !text) continue;
	const camp = campOf.get(username)!;
	const year = yearOf(posted);

	const toks = tokenize(text);
	const war = isWar(text);

	const cy = `${camp}\t${year}`;
	let v = campYear.get(cy);
	if (!v) campYear.set(cy, (v = empty()));
	v.posts++;
	v.tokens += toks.length;
	if (war) {
		v.warPosts++;
		v.warTokens += toks.length;
	}

	let ch = channel.get(username);
	if (!ch) {
		ch = { ...empty(), camp, first: posted, last: posted };
		channel.set(username, ch);
	}
	ch.posts++;
	ch.tokens += toks.length;
	if (posted < ch.first) ch.first = posted;
	if (posted > ch.last) ch.last = posted;

	if (war) {
		ch.warPosts++;
		ch.warTokens += toks.length;
		let tm = campTokens.get(camp);
		if (!tm) campTokens.set(camp, (tm = new Map()));
		for (const t of toks) bump(tm, t);
		const lang = detectLang(text);
		const lk = `${camp}\t${lang}`;
		let lm = campLangTokens.get(lk);
		if (!lm) campLangTokens.set(lk, (lm = new Map()));
		for (const t of toks) bump(lm, t);

		const key = `${camp}\t${year}`;
		let sample = samples.get(key);
		if (!sample) samples.set(key, (sample = new Sample(sampleK)));
		if (text.length >= 60)
			sample.add(hash(username + messageId), {
				username,
				date: new Date(posted * 1000).toISOString().slice(0, 10),
				language: row[4],
				text: text.length > 1600 ? text.slice(0, 1600) : text
			});
	}

	const lower = text.toLowerCase();
	for (const c of matchConcepts(lower)) {
		bump(conceptMap(conceptCamp, camp), c);
		bump(conceptMap(conceptCampYear, cy), c);
		bump(conceptMap(conceptChannel, username), c);
	}

	n++;
	if (n % 100_000 === 0) {
		const el = ((Date.now() - started) / 1000).toFixed(1);
		process.stderr.write(`${n} posts  ${el}s  ${Math.round(n / Number(el))} posts/s\n`);
	}
}

const elapsed = ((Date.now() - started) / 1000).toFixed(1);
mkdirSync(out, { recursive: true });
mkdirSync(join(out, 'samples'), { recursive: true });

// Volumes
const volLines = ['camp,year,posts,war_posts,tokens,war_tokens'];
for (const [k, v] of [...campYear.entries()].sort()) {
	const [camp, year] = k.split('\t');
	volLines.push(`${camp},${year},${v.posts},${v.warPosts},${v.tokens},${v.warTokens}`);
}
writeFileSync(join(out, 'camp_year.csv'), volLines.join('\n') + '\n');

const chLines = ['username,camp,posts,war_posts,tokens,war_tokens,first,last'];
for (const [u, c] of [...channel.entries()].sort()) {
	chLines.push(
		`${u},${c.camp},${c.posts},${c.warPosts},${c.tokens},${c.warTokens},${new Date(c.first * 1000).toISOString().slice(0, 10)},${new Date(c.last * 1000).toISOString().slice(0, 10)}`
	);
}
writeFileSync(join(out, 'channels.csv'), chLines.join('\n') + '\n');

// Concepts
const ccLines = ['camp,concept,posts'];
for (const camp of camps) {
	for (const [c, k] of [...(conceptCamp.get(camp) ?? new Map()).entries()].sort())
		ccLines.push(`${camp},${c},${k}`);
}
writeFileSync(join(out, 'concept_camp.csv'), ccLines.join('\n') + '\n');

const ccyLines = ['camp,year,concept,posts'];
for (const k of [...conceptCampYear.keys()].sort()) {
	const [camp, year] = k.split('\t');
	for (const [c, v] of [...(conceptCampYear.get(k) ?? new Map()).entries()].sort())
		ccyLines.push(`${camp},${year},${c},${v}`);
}
writeFileSync(join(out, 'concept_camp_year.csv'), ccyLines.join('\n') + '\n');

const chcLines = ['username,concept,posts'];
for (const u of [...conceptChannel.keys()].sort()) {
	for (const [c, v] of [...(conceptChannel.get(u) ?? new Map()).entries()].sort())
		chcLines.push(`${u},${c},${v}`);
}
writeFileSync(join(out, 'concept_channel.csv'), chcLines.join('\n') + '\n');

// Token table (only terms with a total count worth modelling)
const totals = new Map<string, number>();
for (const m of campTokens.values())
	for (const [t, c] of m) totals.set(t, (totals.get(t) ?? 0) + c);
const kept = [...totals.entries()].filter(([, c]) => c >= 20).sort((a, b) => b[1] - a[1]);
const langKeys = [...campLangTokens.keys()].sort();
const tokLines = [
	`token\t${camps.join('\t')}\t${langKeys.map((k) => k.replace('\t', ':')).join('\t')}`
];
for (const [t] of kept) {
	const counts = camps.map((c) => campTokens.get(c)?.get(t) ?? 0);
	const langCounts = langKeys.map((k) => campLangTokens.get(k)?.get(t) ?? 0);
	tokLines.push(`${t}\t${counts.join('\t')}\t${langCounts.join('\t')}`);
}
writeFileSync(join(out, 'tokens.tsv'), tokLines.join('\n') + '\n');

// Samples
let sampleCount = 0;
for (const [k, s] of samples) {
	const items = s.final();
	sampleCount += items.length;
	writeFileSync(
		join(out, 'samples', `${k.replace('\t', '-')}.jsonl`),
		items.map((i) => JSON.stringify(i)).join('\n') + '\n'
	);
}

writeFileSync(
	join(out, 'meta.json'),
	JSON.stringify(
		{
			posts: n,
			malformed,
			seconds: Number(elapsed),
			camps,
			channels: channel.size,
			terms: kept.length,
			samples: sampleCount
		},
		null,
		2
	)
);
process.stderr.write(
	`done: ${n} posts, ${channel.size} channels, ${kept.length} terms, ${sampleCount} samples, ${elapsed}s\n`
);
