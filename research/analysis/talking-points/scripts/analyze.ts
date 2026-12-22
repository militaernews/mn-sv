// Merges the per-camp aggregates and derives the paper's quantitative
// results: distinctive vocabulary (log-odds with an informative Dirichlet
// prior), concept prevalence with Wilson intervals, per-channel robustness
// and the LaTeX tables used by talking-points.tex.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const CACHE = '/home/nyx/.cache/mn-tp';
const TABLES = new URL('../tables/', import.meta.url).pathname;
mkdirSync(TABLES, { recursive: true });

const CAMPS = ['RU_OFFICIAL', 'RU_FRONTIER', 'UA_OFFICIAL', 'UA_MEDIA', 'RU_INDEP'];
const CAMP_LABEL: Record<string, string> = {
	RU_OFFICIAL: 'RU official',
	RU_FRONTIER: 'RU frontier',
	UA_OFFICIAL: 'UA official',
	UA_MEDIA: 'UA media',
	RU_INDEP: 'RU independent'
};
const SHORT: Record<string, string> = {
	RU_OFFICIAL: 'RU-off',
	RU_FRONTIER: 'RU-fr',
	UA_OFFICIAL: 'UA-off',
	UA_MEDIA: 'UA-med',
	RU_INDEP: 'RU-ind'
};

const dirs = readdirSync(CACHE)
	.filter((d) => d.startsWith('agg-'))
	.map((d) => `${CACHE}/${d}`);
if (dirs.length !== CAMPS.length)
	throw new Error(`expected ${CAMPS.length} aggregate dirs, got ${dirs.length}`);

function lines(path: string): string[][] {
	return readFileSync(path, 'utf8')
		.split('\n')
		.filter(Boolean)
		.slice(1)
		.map((l) => l.split(','));
}

function tsvLines(path: string): string[][] {
	return readFileSync(path, 'utf8')
		.split('\n')
		.filter(Boolean)
		.slice(1)
		.map((l) => l.split('\t'));
}

type Vol = { posts: number; warPosts: number; tokens: number; warTokens: number };
const empty = (): Vol => ({ posts: 0, warPosts: 0, tokens: 0, warTokens: 0 });

const campYear = new Map<string, Vol>(); // camp|year
const channels = new Map<string, Vol & { camp: string; first: string; last: string }>();
const conceptCamp = new Map<string, Map<string, number>>(); // camp -> concept -> posts
const conceptCampYear = new Map<string, Map<string, number>>(); // camp|year -> concept -> posts
const conceptChannel = new Map<string, Map<string, number>>(); // username -> concept -> posts
const tokens = new Map<string, Map<string, number>>(); // token -> camp|lang -> count
const langCols: string[] = [];
const conceptLabels = new Map<string, string>();

for (const dir of dirs) {
	for (const r of lines(`${dir}/camp_year.csv`)) {
		const [camp, year, posts, warPosts, tok, warTok] = r;
		campYear.set(`${camp}|${year}`, {
			posts: Number(posts),
			warPosts: Number(warPosts),
			tokens: Number(tok),
			warTokens: Number(warTok)
		});
	}
	for (const r of lines(`${dir}/channels.csv`)) {
		const [username, camp, posts, warPosts, tok, warTok, first, last] = r;
		channels.set(username, {
			camp,
			posts: Number(posts),
			warPosts: Number(warPosts),
			tokens: Number(tok),
			warTokens: Number(warTok),
			first,
			last
		});
	}
	for (const r of lines(`${dir}/concept_camp.csv`)) {
		const [camp, concept, posts] = r;
		let m = conceptCamp.get(camp);
		if (!m) conceptCamp.set(camp, (m = new Map()));
		m.set(concept, Number(posts));
	}
	for (const r of lines(`${dir}/concept_camp_year.csv`)) {
		const [camp, year, concept, posts] = r;
		let m = conceptCampYear.get(`${camp}|${year}`);
		if (!m) conceptCampYear.set(`${camp}|${year}`, (m = new Map()));
		m.set(concept, Number(posts));
	}
	for (const r of lines(`${dir}/concept_channel.csv`)) {
		const [username, concept, posts] = r;
		let m = conceptChannel.get(username);
		if (!m) conceptChannel.set(username, (m = new Map()));
		m.set(concept, Number(posts));
	}
	const header = readFileSync(`${dir}/tokens.tsv`, 'utf8').split('\n')[0].split('\t');
	const camp = header[1];
	const cols = header.slice(2); // CAMP:lang
	for (const c of cols) if (!langCols.includes(c)) langCols.push(c);
	for (const r of tsvLines(`${dir}/tokens.tsv`)) {
		const [token, ...counts] = r;
		let m = tokens.get(token);
		if (!m) tokens.set(token, (m = new Map()));
		m.set(camp, Number(counts[0]));
		for (let i = 0; i < cols.length; i++) m.set(cols[i], Number(counts[1 + i]));
	}
}

const years = [...new Set([...campYear.keys()].map((k) => k.split('|')[1]))].sort();
const campTotals = new Map<string, Vol>();
for (const c of CAMPS) campTotals.set(c, empty());
for (const [k, v] of campYear) {
	const c = k.split('|')[0];
	const t = campTotals.get(c)!;
	t.posts += v.posts;
	t.warPosts += v.warPosts;
	t.tokens += v.tokens;
	t.warTokens += v.warTokens;
}

// ---------- log-odds (Monroe et al. 2008) ----------

function countsFor(camps: string[]): { counts: Map<string, number>; n: number } {
	const counts = new Map<string, number>();
	for (const [token, m] of tokens)
		for (const c of camps) {
			const v = m.get(c) ?? 0;
			if (v) counts.set(token, (counts.get(token) ?? 0) + v);
		}
	let n = 0;
	for (const c of camps) n += campTotals.get(c)!.warTokens;
	return { counts, n };
}

/** Share of a camp's kept token mass that is in one detected language. */
function langShare(camp: string, lang: string): number {
	let langMass = 0;
	let totalMass = 0;
	for (const m of tokens.values()) {
		totalMass += m.get(camp) ?? 0;
		langMass += m.get(`${camp}:${lang}`) ?? 0;
	}
	return totalMass ? langMass / totalMass : 0;
}

function countsForLang(camps: string[], lang: string): { counts: Map<string, number>; n: number } {
	const counts = new Map<string, number>();
	for (const [token, m] of tokens) {
		let v = 0;
		for (const c of camps) v += m.get(`${c}:${lang}`) ?? 0;
		if (v) counts.set(token, v);
	}
	let n = 0;
	for (const c of camps) n += campTotals.get(c)!.warTokens * langShare(c, lang);
	return { counts, n };
}

type Scored = { token: string; z: number; delta: number; a: number; b: number };

function logOdds(A: string[], B: string[], a0 = 5000, lang?: string): Scored[] {
	const ca = lang ? countsForLang(A, lang) : countsFor(A);
	const cb = lang ? countsForLang(B, lang) : countsFor(B);
	const out: Scored[] = [];
	const terms = new Set([...ca.counts.keys(), ...cb.counts.keys()]);
	for (const t of terms) {
		const ya = ca.counts.get(t) ?? 0;
		const yb = cb.counts.get(t) ?? 0;
		if (ya + yb < 200) continue;
		if (ya < 30 || yb < 30) continue;
		const alpha = (a0 * (ya + yb)) / (ca.n + cb.n);
		const da = Math.log((ya + alpha) / (ca.n + a0 - ya - alpha));
		const db = Math.log((yb + alpha) / (cb.n + a0 - yb - alpha));
		const delta = da - db;
		const variance = 1 / (ya + alpha) + 1 / (yb + alpha);
		out.push({ token: t, z: delta / Math.sqrt(variance), delta, a: ya, b: yb });
	}
	return out.sort((x, y) => y.z - x.z);
}

const BLOCK = new Set(
	'telegram youtube подпис подписаться підписатися канал канала канале ютуб tiktok instagram facebook twitter vk ссылка ссылке читать далее подробнее видео фото смотреть новости новини news сообщает повідомляє сообщение повідомлення сегодня сьогодні вчера учора год года року років день дня дней раз раза может можно нужно треба будет буде будут будуть есть нет немає который який яка які яке свой своя свои свій свої это це этот цей эта ця эти ці как так только тільки лишь даже навіть уже вже после після перед про через между між над под під при без для от від до из із по за на в у с з к о об https www http коммент комментарии коментарі читайте источник джерело заявил заявила заявили сообщил сообщила сообщили сказал сказав заявив повідомив повідомила повідомили defense defence forces armed ministry group max новость новину новини підтримати прислати надіслати залишити украине україні украина україна россии россия росії росія украины україни російських украинских тасс предложить region situation бот последствия stated reports area time strikes drone drones against reported military units brigade artillery войск группировк направлени ходе тыс отметил республик стран губернатор военнослужащ сутки мид обороны федераци област район ранее результате рублей российск украинск украин росси военной военных пво днр курской главное срочно важно внимание увага терміново важливо больше более подпишись подписывайтесь підпишіться читайте смотрите прислать net eng підписатись зазначив словами час information али insider vpn комментарии комментарий bot chat чат'.split(
		' '
	)
);

function cleanTerms(list: Scored[], k = 30): Scored[] {
	return list
		.filter((s) => s.token.length >= 3 && !/^\d+$/.test(s.token) && !BLOCK.has(s.token))
		.slice(0, k);
}

const distinctByCamp = new Map<string, Scored[]>();
for (const c of CAMPS)
	distinctByCamp.set(
		c,
		cleanTerms(
			logOdds(
				[c],
				CAMPS.filter((x) => x !== c)
			),
			30
		)
	);

const RU = ['RU_OFFICIAL', 'RU_FRONTIER'];
const UA = ['UA_OFFICIAL', 'UA_MEDIA'];
const ruVsUa = cleanTerms(logOdds(RU, UA), 60);
const uaVsRu = cleanTerms(logOdds(UA, RU), 60);
// The same contrast inside the one language both sides publish in heavily.
const ruVsUaRu = cleanTerms(logOdds(RU, UA, 5000, 'ru'), 60);
const uaVsRuRu = cleanTerms(logOdds(UA, RU, 5000, 'ru'), 60);

// ---------- concept prevalence ----------

const PREVALENCE_CONCEPTS = [...new Set([...conceptCamp.values()].flatMap((m) => [...m.keys()]))];

function prevalence(camp: string, concept: string): { k: number; n: number; p: number } {
	const k = conceptCamp.get(camp)?.get(concept) ?? 0;
	const n = campTotals.get(camp)!.posts;
	return { k, n, p: n ? k / n : 0 };
}

function wilson(k: number, n: number, z = 1.96): [number, number] {
	if (!n) return [0, 0];
	const p = k / n;
	const d = 1 + (z * z) / n;
	const c = p + (z * z) / (2 * n);
	const s = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
	return [Math.max(0, (c - s) / d), Math.min(1, (c + s) / d)];
}

const rank = [...PREVALENCE_CONCEPTS].sort((a, b) => {
	const pa = Math.max(...CAMPS.slice(0, 4).map((c) => prevalence(c, a).p));
	const pb = Math.max(...CAMPS.slice(0, 4).map((c) => prevalence(c, b).p));
	return pb - pa;
});

// per-channel prevalence (equal weight per channel), channels with >=100 posts
const channelPrev = new Map<string, number>(); // camp|concept -> median
for (const c of CAMPS) {
	const chans = [...channels.entries()].filter(([, v]) => v.camp === c && v.posts >= 100);
	for (const concept of PREVALENCE_CONCEPTS) {
		const vals: number[] = [];
		for (const [u, v] of chans)
			vals.push(((conceptChannel.get(u)?.get(concept) ?? 0) / v.posts) * 100);
		vals.sort((a, b) => a - b);
		const med = vals.length ? vals[Math.floor(vals.length / 2)] : 0;
		channelPrev.set(`${c}|${concept}`, med);
	}
}

// ---------- LaTeX output ----------

const CYR: Record<string, string> = {
	а: 'a',
	б: 'b',
	в: 'v',
	г: 'g',
	д: 'd',
	е: 'e',
	ё: 'yo',
	ж: 'zh',
	з: 'z',
	и: 'i',
	й: 'y',
	к: 'k',
	л: 'l',
	м: 'm',
	н: 'n',
	о: 'o',
	п: 'p',
	р: 'r',
	с: 's',
	т: 't',
	у: 'u',
	ф: 'f',
	х: 'kh',
	ц: 'ts',
	ч: 'ch',
	ш: 'sh',
	щ: 'shch',
	ъ: '',
	ы: 'y',
	ь: '',
	э: 'e',
	ю: 'yu',
	я: 'ya',
	і: 'i',
	ї: 'yi',
	є: 'ye',
	ґ: 'g'
};

function texTerm(t: string): string {
	const isCyr = /[\u0400-\u04FF]/.test(t);
	const s = t.replace(/[\u0400-\u04FF]/g, (ch) => CYR[ch] ?? ch);
	const safe = s.replace(/[\\{}$&#^_%~]/g, (m) => `\\${m}`);
	return isCyr ? `\\emph{${safe}}` : safe;
}

function pct(x: number, d = 1): string {
	return (100 * x).toFixed(d);
}

function texHeader(cols: string, spec: string, caption: string, label: string): string {
	return [
		'\\begin{table}[H]',
		'\\centering',
		`\\caption{${caption}}`,
		`\\label{${label}}`,
		`\\begin{tabular}{${spec}}`,
		'\\toprule',
		`${cols} \\\\`,
		'\\midrule'
	].join('\n');
}

function texFooter(): string {
	return ['\\bottomrule', '\\end{tabular}', '\\end{table}'].join('\n');
}

// corpus table
{
	const rows = CAMPS.map((c) => {
		const t = campTotals.get(c)!;
		const nChan = [...channels.values()].filter((v) => v.camp === c).length;
		return `${CAMP_LABEL[c]} & ${nChan} & ${t.posts.toLocaleString('en-US').replace(/,/g, '{,}')} & ${pct(t.warPosts / t.posts)} & ${(t.warTokens / 1e6).toFixed(1)} \\\\`;
	}).join('\n');
	const t = texHeader(
		'Camp & Channels & Posts & War share (\\%) & War tokens (M)',
		'lrrrr',
		'Analysis corpus by camp, 24 February 2022 to 20 December 2026.',
		'tab:corpus'
	);
	writeFileSync(`${TABLES}corpus.tex`, `${t}\n${rows}\n${texFooter()}\n`);
}

// distinctive terms table
{
	const rows: string[] = [];
	for (let i = 0; i < 12; i++) {
		const cells = CAMPS.map((c) => {
			const s = distinctByCamp.get(c)![i];
			return s ? `${texTerm(s.token)} ${s.z.toFixed(1)}` : '---';
		});
		rows.push(cells.join(' & ') + ' \\\\');
	}
	const t = texHeader(
		CAMPS.map((c) => SHORT[c]).join(' & '),
		'p{2.4cm}p{2.4cm}p{2.4cm}p{2.4cm}p{2.4cm}',
		'Most distinctive terms per camp against the other camps (log-odds $z$), transliterated. Higher $z$ means the term is more concentrated in that camp.',
		'tab:distinctive'
	);
	writeFileSync(`${TABLES}distinctive.tex`, `${t}\n\\small\n${rows.join('\n')}\n${texFooter()}\n`);
}

// RU vs UA contrast
{
	const rows = ruVsUa.slice(0, 20).map((s, i) => {
		const u = uaVsRu[i];
		return `${texTerm(s.token)} & ${s.a} & ${s.b} & ${s.z.toFixed(1)} & ${texTerm(u.token)} & ${u.a} & ${u.b} & ${u.z.toFixed(1)} \\\\`;
	});
	const head =
		'\\multicolumn{4}{c}{More Russian} & \\multicolumn{4}{c}{More Ukrainian} \\\\\n\\cmidrule(lr){1-4}\\cmidrule(lr){5-8}\nTerm & RU & UA & $z$ & Term & UA & RU & $z$';
	const t = texHeader(
		head,
		'lrrr lrrr',
		'Contrastive vocabulary of the Russian-aligned and Ukrainian-aligned camps (pooled posts, log-odds $z$). Counts are token occurrences.',
		'tab:contrast'
	);
	writeFileSync(`${TABLES}contrast.tex`, `${t}\n${rows.join('\n')}\n${texFooter()}\n`);
}

// RU vs UA contrast, Russian-language posts only
{
	const rows = ruVsUaRu.slice(0, 20).map((s, i) => {
		const u = uaVsRuRu[i];
		return `${texTerm(s.token)} & ${s.a} & ${s.b} & ${s.z.toFixed(1)} & ${texTerm(u.token)} & ${u.a} & ${u.b} & ${u.z.toFixed(1)} \\\\`;
	});
	const head =
		'\\multicolumn{4}{c}{More Russian} & \\multicolumn{4}{c}{More Ukrainian} \\\\\n\\cmidrule(lr){1-4}\\cmidrule(lr){5-8}\nTerm & RU & UA & $z$ & Term & UA & RU & $z$';
	const t = texHeader(
		head,
		'lrrr lrrr',
		'Contrastive vocabulary within Russian-language posts only (log-odds $z$), removing the language-mix confound.',
		'tab:contrastru'
	);
	writeFileSync(`${TABLES}contrast_ru.tex`, `${t}\n${rows.join('\n')}\n${texFooter()}\n`);
}

// concepts overall
{
	const rows = rank.slice(0, 24).map((concept) => {
		const cells = CAMPS.map((c) => {
			const { k, n, p } = prevalence(c, concept);
			const [lo, hi] = wilson(k, n);
			return `${pct(p)} (${pct(hi - p)})`;
		});
		return `${concept.replace(/_/g, '\\_')} & ${cells.join(' & ')} \\\\`;
	});
	const t = texHeader(
		`Concept & ${CAMPS.map((c) => SHORT[c]).join(' & ')}`,
		'lrrrrr',
		"Talking-point prevalence: share of a camp's posts matching the concept lexicon (\\%), with the half-width of the 95\\% Wilson interval in parentheses.",
		'tab:concepts'
	);
	writeFileSync(`${TABLES}concepts.tex`, `${t}\n\\small\n${rows.join('\n')}\n${texFooter()}\n`);
}

// concepts by year for pooled RU and pooled UA
{
	const pool = (camps: string[], y: string, concept: string) => {
		let k = 0;
		let n = 0;
		for (const c of camps) {
			k += conceptCampYear.get(`${c}|${y}`)?.get(concept) ?? 0;
			n += campYear.get(`${c}|${y}`)?.posts ?? 0;
		}
		return n ? (100 * k) / n : 0;
	};
	const focus = rank.slice(0, 12);
	const rows = focus.map((concept) => {
		const cells = years.flatMap((y) => [
			pool(RU, y, concept).toFixed(1),
			pool(UA, y, concept).toFixed(1)
		]);
		return `${concept.replace(/_/g, '\\_')} & ${cells.join(' & ')} \\\\`;
	});
	const head = `Concept & ${years.map((y) => `\\multicolumn{2}{c}{${y}}`).join(' & ')} \\\\\n${years.map(() => '\\cmidrule(lr){2-3}').join('')}\n & ${years.map(() => 'RU & UA').join(' & ')}`;
	const t = texHeader(
		head,
		'l' + 'rr'.repeat(years.length),
		'Talking-point prevalence by year (\\% of posts), Russian-aligned camps pooled versus Ukrainian-aligned camps pooled.',
		'tab:conceptyears'
	);
	writeFileSync(
		`${TABLES}concept_years.tex`,
		`${t}\n\\scriptsize\n${rows.join('\n')}\n${texFooter()}\n`
	);
}

// trend figure: four concepts, RU versus UA pooled, 2022-2026
{
	const pool = (cs: string[], y: string, concept: string) => {
		let k = 0;
		let n = 0;
		for (const c of cs) {
			k += conceptCampYear.get(`${c}|${y}`)?.get(concept) ?? 0;
			n += campYear.get(`${c}|${y}`)?.posts ?? 0;
		}
		return n ? (100 * k) / n : 0;
	};
	const panels: [string, string][] = [
		['putin', 'Putin'],
		['drone_war', 'Drones'],
		['war_word', "The word ``war''"],
		['negotiations', 'Negotiations']
	];
	const plot = ([concept, label]: [string, string], i: number) => {
		const ru = years.map((y) => `(${y},${pool(RU, y, concept).toFixed(2)})`).join(' ');
		const ua = years.map((y) => `(${y},${pool(UA, y, concept).toFixed(2)})`).join(' ');
		return `\\begin{minipage}{0.47\\textwidth}
\\centering
\\begin{tikzpicture}
\\begin{axis}[width=\\linewidth,height=4.2cm,title={${label}},ymin=0,
  xtick={${years.join(',')}},xticklabels={${years.map((y) => y.slice(2)).join(',')}},
  tick label style={font=\\scriptsize},title style={font=\\small},
  xlabel style={font=\\scriptsize},ylabel style={font=\\scriptsize},
  legend style={font=\\tiny,draw=none}${i === 0 ? ',legend pos=north west' : ''}]
\\addplot[mnOrange,thick,mark=*] coordinates {${ru}};
\\addplot[mnBlue,thick,mark=square*] coordinates {${ua}};
${i === 0 ? '\\legend{RU-aligned, UA-aligned}' : ''}
\\end{axis}
\\end{tikzpicture}
\\end{minipage}${i % 2 === 1 ? '\n\n\\medskip\n\n' : '\\hfill'}`;
	};
	writeFileSync(
		`${TABLES}figure_trends.tex`,
		`\\begin{figure}[H]
\\centering
${panels.map(plot).join('\n')}
\\caption{Concept prevalence by year, Russian-aligned camps pooled (orange) and Ukrainian-aligned camps pooled (blue), as a share of each side's posts.}
\\label{fig:trends}
\\end{figure}
`
	);
}

// per-channel medians (robustness)
{
	const rows = rank.slice(0, 16).map((concept) => {
		const cells = CAMPS.map((c) => channelPrev.get(`${c}|${concept}`)!.toFixed(1));
		return `${concept.replace(/_/g, '\\_')} & ${cells.join(' & ')} \\\\`;
	});
	const t = texHeader(
		`Concept & ${CAMPS.map((c) => SHORT[c]).join(' & ')}`,
		'lrrrrr',
		'Equal-weight check: median per-channel prevalence of each concept (\\%), channels with at least 100 posts.',
		'tab:channelprev'
	);
	writeFileSync(`${TABLES}channel_prev.tex`, `${t}\n\\small\n${rows.join('\n')}\n${texFooter()}\n`);
}

// machine-readable summary
const summary = {
	camps: Object.fromEntries(
		CAMPS.map((c) => {
			const t = campTotals.get(c)!;
			return [
				c,
				{
					...t,
					channels: [...channels.values()].filter((v) => v.camp === c).length,
					topTerms: distinctByCamp
						.get(c)!
						.slice(0, 15)
						.map((s) => s.token),
					languageShares: Object.fromEntries(
						['ru', 'uk', 'en', 'de'].map((l) => [l, +(100 * langShare(c, l)).toFixed(1)])
					),
					topConcepts: [...(conceptCamp.get(c) ?? new Map())]
						.sort((a, b) => b[1] - a[1])
						.slice(0, 8)
						.map(([k, v]) => [k, v, +((100 * v) / t.posts).toFixed(1)])
				}
			];
		})
	),
	ruVsUa: ruVsUa.slice(0, 40),
	uaVsRu: uaVsRu.slice(0, 40),
	years
};
writeFileSync(`${CACHE}/summary.json`, JSON.stringify(summary, null, 2));
writeFileSync(
	`${CACHE}/terms_inspect.tsv`,
	['camp\ttoken\tz\tdelta\tcount_camp\tcount_rest']
		.concat(
			CAMPS.flatMap((c) =>
				distinctByCamp
					.get(c)!
					.map((s) => `${c}\t${s.token}\t${s.z.toFixed(2)}\t${s.delta.toFixed(2)}\t${s.a}\t${s.b}`)
			)
		)
		.join('\n') + '\n'
);

console.error(
	`camps: ${CAMPS.map((c) => `${c}=${campTotals.get(c)!.posts}`).join(' ')}\n` +
		`terms kept per camp: ${CAMPS.map((c) => distinctByCamp.get(c)!.length).join(',')}\n` +
		`concepts: ${PREVALENCE_CONCEPTS.length}, years: ${years.join(',')}`
);
