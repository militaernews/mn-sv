// MNChat community-chat analysis: volume, languages, war share, talking-point
// concepts, participation structure and samples of war discussion and reply
// threads for qualitative coding.
//
//   bun run mnchat.ts [--file=...] [--out=...]

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { csvRecords, detectLang, gzChunks, hash, isWar, Sample, tokenize } from './lib';
import { matchConcepts } from './concepts';

const arg = new Map<string, string>();
for (const a of process.argv.slice(2)) {
	const [k, ...v] = a.split('=');
	arg.set(k.replace(/^--/, ''), v.join('='));
}
const FILE = arg.get('file') ?? '/home/nyx/.cache/mn-tp/mnchat.csv.gz';
const OUT = arg.get('out') ?? '/home/nyx/.cache/mn-tp/mnchat';
mkdirSync(join(OUT, 'samples'), { recursive: true });

type Msg = {
	id: number;
	user: number;
	ts: string;
	month: string;
	reply: number | null;
	media: string;
	text: string;
	lang: string;
	war: boolean;
	concepts: string[];
};
const msgs: Msg[] = [];
let header = true;
for await (const row of csvRecords(gzChunks(FILE))) {
	if (header) {
		header = false;
		continue;
	}
	const [id, , user, ts, reply, media, text] = row;
	if (!text) continue;
	const t = text.trim();
	if (!t) continue;
	msgs.push({
		id: Number(id),
		user: Number(user),
		ts,
		month: ts.slice(0, 7),
		reply: reply ? Number(reply) : null,
		media,
		text: t,
		lang: detectLang(t),
		war: isWar(t),
		concepts: matchConcepts(t.toLowerCase())
	});
}

const byId = new Map(msgs.map((m) => [m.id, m]));

// volume and language
const months = new Map<string, { total: number; war: number; lang: Record<string, number> }>();
for (const m of msgs) {
	let v = months.get(m.month);
	if (!v) months.set(m.month, (v = { total: 0, war: 0, lang: {} }));
	v.total++;
	if (m.war) v.war++;
	v.lang[m.lang] = (v.lang[m.lang] ?? 0) + 1;
}

// concepts per month and overall
const concept = new Map<string, number>();
const conceptMonth = new Map<string, Map<string, number>>();
for (const m of msgs) {
	if (!m.war) continue;
	for (const c of m.concepts) {
		concept.set(c, (concept.get(c) ?? 0) + 1);
		let cm = conceptMonth.get(m.month);
		if (!cm) conceptMonth.set(m.month, (cm = new Map()));
		cm.set(c, (cm.get(c) ?? 0) + 1);
	}
}

// users
const users = new Map<number, { n: number; war: number; sample: string[] }>();
for (const m of msgs) {
	let u = users.get(m.user);
	if (!u) users.set(m.user, (u = { n: 0, war: 0, sample: [] }));
	u.n++;
	if (m.war) u.war++;
	if (u.sample.length < 3 && m.text.length > 20)
		u.sample.push(m.text.slice(0, 160).replace(/\n/g, ' '));
}

// tokens in war messages
const tokens = new Map<string, number>();
for (const m of msgs) {
	if (!m.war) continue;
	for (const t of tokenize(m.text)) tokens.set(t, (tokens.get(t) ?? 0) + 1);
}

// samples: war messages per month
const samples = new Map<string, Sample>();
for (const m of msgs) {
	if (!m.war || m.text.length < 80) continue;
	let s = samples.get(m.month);
	if (!s) samples.set(m.month, (s = new Sample(120)));
	s.add(hash(`${m.id}`), {
		id: m.id,
		date: m.ts.slice(0, 10),
		lang: m.lang,
		concepts: m.concepts,
		text: m.text.slice(0, 1500)
	});
}

// reply threads around war messages
const threads = new Map<number, { parent: Msg; replies: Msg[] }>();
for (const m of msgs) {
	if (!m.reply) continue;
	const parent = byId.get(m.reply);
	if (!parent) continue;
	if (!(parent.war || m.war)) continue;
	let th = threads.get(parent.id);
	if (!th) threads.set(parent.id, (th = { parent, replies: [] }));
	if (th.replies.length < 8) th.replies.push(m);
}
const threadSample = new Sample(180);
for (const [id, th] of threads)
	threadSample.add(hash(`t${id}`), {
		id,
		parent: { date: th.parent.ts.slice(0, 10), text: th.parent.text.slice(0, 900) },
		replies: th.replies.map((r) => ({
			date: r.ts.slice(0, 10),
			lang: r.lang,
			text: r.text.slice(0, 700)
		}))
	});

// forwards from channels (Telegram service account 777000)
const forwards = msgs.filter((m) => m.user === 777000);
const forwardSample = new Sample(40);
for (const f of forwards)
	forwardSample.add(hash(`f${f.id}`), { date: f.ts.slice(0, 10), text: f.text.slice(0, 900) });

for (const [k, s] of samples) {
	const items = s.final();
	if (items.length < 10) continue;
	writeFileSync(
		join(OUT, 'samples', `mnchat-${k}.jsonl`),
		items.map((i) => JSON.stringify(i)).join('\n') + '\n'
	);
}
writeFileSync(
	join(OUT, 'samples', 'mnchat-threads.jsonl'),
	threadSample
		.final()
		.map((i) => JSON.stringify(i))
		.join('\n') + '\n'
);
writeFileSync(
	join(OUT, 'samples', 'mnchat-forwards.jsonl'),
	forwardSample
		.final()
		.map((i) => JSON.stringify(i))
		.join('\n') + '\n'
);

writeFileSync(
	join(OUT, 'concepts.csv'),
	['concept,posts']
		.concat([...concept.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k},${v}`))
		.join('\n') + '\n'
);
writeFileSync(
	join(OUT, 'users.csv'),
	['user_id,messages,war_messages,sample']
		.concat(
			[...users.entries()]
				.sort((a, b) => b[1].n - a[1].n)
				.map(([id, u]) => `${id},${u.n},${u.war},"${u.sample.join(' | ').replace(/"/g, '""')}"`)
		)
		.join('\n') + '\n'
);
writeFileSync(
	join(OUT, 'tokens.tsv'),
	[...tokens.entries()]
		.sort((a, b) => b[1] - a[1])
		.slice(0, 2000)
		.map(([k, v]) => `${k}\t${v}`)
		.join('\n') + '\n'
);

const totalWar = msgs.filter((m) => m.war).length;
const summary = {
	messages: msgs.length,
	warMessages: totalWar,
	warShare: totalWar / msgs.length,
	months: Object.fromEntries(months),
	concepts: Object.fromEntries([...concept.entries()].sort((a, b) => b[1] - a[1])),
	conceptMonth: Object.fromEntries(
		[...conceptMonth.entries()].map(([k, v]) => [k, Object.fromEntries(v)])
	),
	topUsers: [...users.entries()]
		.sort((a, b) => b[1].n - a[1].n)
		.slice(0, 25)
		.map(([id, u]) => ({ id, ...u })),
	forwards: forwards.length,
	threads: threads.size,
	medianThreadReplies: (() => {
		const l = [...threads.values()].map((t) => t.replies.length).sort((a, b) => a - b);
		return l.length ? l[Math.floor(l.length / 2)] : 0;
	})()
};
writeFileSync(join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
console.error(
	`mnchat: ${msgs.length} messages, ${totalWar} war-related (${((100 * totalWar) / msgs.length).toFixed(1)}%), ${forwards.length} channel forwards, ${threads.size} war threads`
);
