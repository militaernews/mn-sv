#!/usr/bin/env bun
/** Complete the Newsmix source metadata with an AI, one source at a time.
 *
 * For every source that still lacks a description, a Latin display name, a
 * reliability rating, a category, an official mark or an automated factuality
 * score, one JSON question goes to the model. The answer is validated, and only
 * empty fields are written: a second run is safe and never downgrades data
 * that an editor or the data API already set.
 *
 * Languages are not guessed: the usual languages of a channel come from the
 * per-post detection in `mn_post_text`; the model only fills a single language
 * when the channel has no stored posts.
 *
 * Usage:
 *   DATABASE_URL=postgres://… OPENROUTER_API_KEY=… \
 *     bun backend/scripts/enrich-sources.ts --limit 25 [--model M] [--dry-run]
 */
import { SQL } from 'bun';
import { mkdir } from 'node:fs/promises';

// ── Options ────────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
const option = (name: string) => {
	const at = args.indexOf(`--${name}`);
	return at >= 0 ? args[at + 1] : undefined;
};
const flag = (name: string) => args.includes(`--${name}`);

const limit = Math.max(1, Number(option('limit') ?? 25));
const model = option('model') ?? 'openai/gpt-4o-mini';
const dryRun = flag('dry-run');
/** Write the selected sources as batch files for an AI to answer, or apply its answers. */
const exportDir = option('export');
const applyDir = option('apply');
/** Work on one-person channels: name them by the person and say what they are. */
const people = flag('people');
const databaseUrl = process.env.DATABASE_URL;
const apiKey = process.env.OPENROUTER_API_KEY;
if (!databaseUrl) {
	console.error('DATABASE_URL is required');
	process.exit(1);
}
if (!apiKey && !dryRun && !exportDir && !applyDir) {
	console.error('OPENROUTER_API_KEY is required (or pass --dry-run, --export or --apply)');
	process.exit(1);
}

const sql = new SQL(databaseUrl);

// ── Vocabulary (keep in sync with the data API's analysis/prompt.rs) ───────

const CATEGORIES: [string, string][] = [
	['news', 'news channel reporting current events'],
	['media', 'channel of an established media outlet (newspaper, TV, news agency)'],
	['milblog', "military blogger, war correspondent or soldier's channel"],
	['osint', 'open-source intelligence: geolocation, maps, imagery, equipment losses'],
	['analysis', 'analysis, commentary and opinion'],
	['aggregator', 'mostly reposts and forwards from other channels'],
	['government', 'government, ministry, armed forces, military unit or other state body'],
	['public_figure', 'personal channel of a politician, official or other public figure'],
	['memes', 'memes, satire and humour'],
	['other', 'anything else']
];
const CATEGORY_KEYS = CATEGORIES.map(([key]) => key);

/** A name is nice when it is Latin script; Cyrillic, Arabic or CJK needs one. */
const hasNonLatin = (value: string) => /[^\u0000-\u024f\u1e00-\u1eff]/.test(value);

// ── Rows to work on ────────────────────────────────────────────────────────

interface Row {
	channel_id: number;
	username: string | null;
	channel_name: string;
	display_name: string | null;
	bias: string | null;
	description: string | null;
	language: string | null;
	reliability: number | null;
	category: string | null;
	official: boolean | null;
	factuality: number | null;
	analysis_category: string | null;
	analysis_official: boolean | null;
	languages: unknown;
	samples: string | null;
	post_languages: string | null;
}

const rows: Row[] = applyDir
	? []
	: await sql`
	select s.channel_id, s.username, s.channel_name, s.display_name, s.bias, s.description,
		s.language, s.reliability, s.category, s.official,
		a.factuality, a.category as analysis_category, a.official as analysis_official, a.languages,
		(select string_agg(t.text, E'\n---\n') from (
			select text from mn_post_text where channel_id = s.channel_id
			order by posted_at desc limit 3) t) as samples,
		(select string_agg(l.language || ':' || l.count, ',' order by l.count desc) from (
			select language, count(*) as count from (
				select language from mn_post_text where channel_id = s.channel_id
				order by posted_at desc limit 2000) p
			where language is not null group by 1 order by 2 desc limit 3) l) as post_languages
	from sources s
	left join mn_channel_analysis a on a.channel_id = s.channel_id
	${
		people
			? sql`where s.category = 'public_figure'`
			: sql`where s.reliability is null
		or coalesce(s.description, '') = ''
		or coalesce(s.display_name, '') = ''
		or s.category is null
		or s.official is null
		or a.factuality is null
		or (a.languages is null and exists (select 1 from mn_post_text where channel_id = s.channel_id))`
	}
	order by s.is_active desc, s.channel_id
	limit ${limit}`;

console.log(
	`${rows.length} source(s) to enrich (limit ${limit}, model ${model}${dryRun ? ', dry run' : ''})`
);

// ── Prompt ────────────────────────────────────────────────────────────────

const SYSTEM =
	'You assess Telegram channels for a news monitoring site that tracks the war in Ukraine ' +
	'and other conflicts. Judge only from the information given. Answer with one JSON object and nothing else.';

const excerpt = (text: string, chars: number) => {
	const flat = text.split(/\s+/).filter(Boolean).join(' ');
	return flat.length <= chars ? flat : `${flat.slice(0, chars)}…`;
};

function prompt(row: Row): string {
	const categories = CATEGORIES.map(([key, text]) => `- ${key}: ${text}`).join('\n');
	const posts = (row.samples ?? '')
		.split('\n---\n')
		.map((text, index) => `[${index + 1}] ${excerpt(text, 240)}`)
		.join('\n');
	const currentName = row.display_name || row.channel_name;
	return `Channel title: ${excerpt(row.channel_name, 128)}
Username: ${row.username ? `@${row.username}` : 'none (private)'}
Current display name: ${excerpt(currentName, 128)}
Description: ${row.description ? excerpt(row.description, 600) : 'none'}
Country hint (from the source list): ${row.bias || 'unknown'}

Recent posts (newest first):
${posts || 'none stored'}

Return a JSON object with these keys:
"description": one or two neutral English sentences about what the channel covers, for its profile page.
"category": exactly one of these keys:
${categories}
"official": true only if this is the official account of a state body, armed forces unit, government, ministry, politician in office or an established organisation, not a fan or news channel about them.
"factuality": an integer from 1 to 5 for how factual the posts are: 1 = frequently false or fabricated claims, 2 = often misleading, unsourced or propaganda, 3 = mixed, 4 = mostly accurate and measured, 5 = consistently factual, sourced and careful.
"factuality_note": one or two neutral English sentences explaining the factuality rating.
"reliability": an integer from 1 to 5 for how trustworthy the channel is overall as a source: 1 = unreliable, 2 = often unreliable, 3 = mixed, 4 = mostly reliable, 5 = very reliable.
"reliability_note": one short English sentence with the reason.
"latin_name": a nice Latin-script name for the channel - transliterate or translate the current name, keep proper nouns recognisable - or "" when the current name is already Latin script.
"language": the main ISO 639-1 language code of the channel (e.g. uk, ru, en, de, ar, fa, tr), or "" when unknown.`;
}

// ── Answer handling ───────────────────────────────────────────────────────

interface Answer {
	description: string;
	category: string;
	official: boolean;
	factuality: number;
	factuality_note: string;
	reliability: number;
	reliability_note: string;
	latin_name: string;
	language: string;
}

const clampScore = (value: unknown): number | null => {
	const score = Math.round(Number(value));
	return Number.isInteger(score) && score >= 1 && score <= 5 ? score : null;
};
const plain = (value: unknown, max: number) =>
	typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';

/** Validate one answer; null when it cannot be used at all. */
function check(value: unknown): Answer | null {
	if (!value || typeof value !== 'object') return null;
	const raw = value as Record<string, unknown>;
	const category = CATEGORY_KEYS.includes(String(raw.category)) ? String(raw.category) : 'other';
	const factuality = clampScore(raw.factuality);
	const reliability = clampScore(raw.reliability);
	if (factuality === null || reliability === null) return null;
	const language = plain(raw.language, 8).toLowerCase();
	return {
		description: plain(raw.description, 400),
		category,
		official: raw.official === true || raw.official === 'true',
		factuality,
		factuality_note: plain(raw.factuality_note, 400),
		reliability,
		reliability_note: plain(raw.reliability_note, 200),
		latin_name: plain(raw.latin_name, 128),
		language: /^[a-z]{2}$/.test(language) ? language : ''
	};
}

async function ask(row: Row): Promise<Answer | null> {
	const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
		method: 'POST',
		headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
		body: JSON.stringify({
			model,
			temperature: 0,
			messages: [
				{ role: 'system', content: SYSTEM },
				{ role: 'user', content: prompt(row) }
			]
		}),
		signal: AbortSignal.timeout(120_000)
	});
	if (!response.ok) {
		const body = await response.text().catch(() => '');
		throw new Error(`OpenRouter ${response.status}: ${body.slice(0, 300)}`);
	}
	const result = (await response.json()) as {
		choices?: { message?: { content?: string } }[];
	};
	const text = result.choices?.[0]?.message?.content ?? '';
	const start = text.indexOf('{');
	const end = text.lastIndexOf('}');
	if (start < 0 || end <= start) return null;
	try {
		return check(JSON.parse(text.slice(start, end + 1)));
	} catch {
		return null;
	}
}

// ── Writes (only into empty fields) ───────────────────────────────────────

/** Usual languages from the stored posts: [{code, share}] for up to two. */
function usualLanguages(column: string | null): { code: string; share: number }[] {
	const counts = (column ?? '')
		.split(',')
		.map((part) => part.split(':'))
		.filter(([code, count]) => code && Number(count) > 0)
		.map(([code, count]) => ({ code, count: Number(count) }));
	const total = counts.reduce((sum, row) => sum + row.count, 0);
	if (!total) return [];
	return counts
		.sort((a, b) => b.count - a.count)
		.slice(0, 2)
		.map((row) => ({ code: row.code, share: Math.round((row.count / total) * 100) / 100 }));
}

async function write(row: Row, answer: Answer): Promise<void> {
	const languages = usualLanguages(row.post_languages);
	const language = languages[0]?.code ?? answer.language;
	const latinNeeded =
		answer.latin_name !== '' &&
		(!row.display_name || row.display_name.trim() === '' || hasNonLatin(row.display_name));

	await sql`
		update sources set
			description = coalesce(nullif(description, ''), ${answer.description || null}),
			display_name = case when ${latinNeeded} then ${answer.latin_name} else display_name end,
			reliability = coalesce(reliability, ${answer.reliability}),
			reliability_note = coalesce(nullif(reliability_note, ''), ${`Automated first pass: ${answer.reliability_note || 'AI assessment, not yet reviewed.'}`}),
			reliability_at = coalesce(reliability_at, now()),
			category = coalesce(category, ${answer.category}),
			official = coalesce(official, ${answer.official}),
			language = coalesce(nullif(language, ''), ${language || null})
		where channel_id = ${Number(row.channel_id)}`;

	await sql`
		insert into mn_channel_analysis
			(channel_id, category, official, factuality, factuality_note, posts_sampled, model,
			 analysed_at, languages, languages_at, latin_name, original_name, latin_at)
		values (${Number(row.channel_id)}, ${answer.category}, ${answer.official}, ${answer.factuality},
			${answer.factuality_note}, ${(row.samples ?? '').split('\n---\n').filter(Boolean).length},
			${`${model} (enrich script)`}, now(), ${languages.length ? JSON.stringify(languages) : null}::jsonb,
			${languages.length ? new Date() : null}, ${latinNeeded ? answer.latin_name : null},
			${latinNeeded ? row.display_name || row.channel_name : null},
			${latinNeeded ? new Date() : null})
		on conflict (channel_id) do update set
			category = coalesce(mn_channel_analysis.category, excluded.category),
			official = coalesce(mn_channel_analysis.official, excluded.official),
			factuality = coalesce(mn_channel_analysis.factuality, excluded.factuality),
			factuality_note = coalesce(mn_channel_analysis.factuality_note, excluded.factuality_note),
			posts_sampled = coalesce(mn_channel_analysis.posts_sampled, excluded.posts_sampled),
			model = coalesce(mn_channel_analysis.model, excluded.model),
			analysed_at = coalesce(mn_channel_analysis.analysed_at, excluded.analysed_at),
			languages = coalesce(mn_channel_analysis.languages, excluded.languages),
			languages_at = coalesce(mn_channel_analysis.languages_at, excluded.languages_at),
			latin_name = coalesce(mn_channel_analysis.latin_name, excluded.latin_name),
			original_name = coalesce(mn_channel_analysis.original_name, excluded.original_name),
			latin_at = coalesce(mn_channel_analysis.latin_at, excluded.latin_at)`;
}

// ── Run ───────────────────────────────────────────────────────────────────

/** Batch size when handing sources to an AI as files. */
const BATCH = 30;

async function exportBatches(selected: Row[], dir: string): Promise<void> {
	await mkdir(dir, { recursive: true });
	for (let index = 0; index < selected.length; index += BATCH) {
		const name = `batch-${String(index / BATCH + 1).padStart(3, '0')}`;
		await Bun.write(
			`${dir}/${name}.json`,
			JSON.stringify({ sources: selected.slice(index, index + BATCH) }, null, 2)
		);
	}
	console.log(`wrote ${Math.ceil(selected.length / BATCH)} batch(es) of up to ${BATCH} to ${dir}`);
}

async function applyAnswers(dir: string): Promise<void> {
	const files = [...new Bun.Glob('batch-*.out.json').scanSync({ cwd: dir })].sort();
	let written = 0;
	let skipped = 0;
	for (const file of files) {
		const batch = (await Bun.file(`${dir}/${file.replace('.out.json', '.json')}`).json()) as {
			sources: Row[];
		};
		const answers = (await Bun.file(`${dir}/${file}`).json()) as {
			answers?: Record<string, unknown>[];
		};
		const byId = new Map(batch.sources.map((row) => [String(row.channel_id), row]));
		for (const raw of answers.answers ?? []) {
			const row = byId.get(String(raw.channel_id));
			if (!row) {
				skipped += 1;
				continue;
			}
			// One-person channels are renamed to the person and described by their role.
			if (people) {
				const name = plain(raw.person_name, 128);
				const about = plain(raw.description, 400);
				if (!name || !about) {
					skipped += 1;
					continue;
				}
				await sql`update sources set display_name = ${name}, description = ${about}
					where channel_id = ${Number(row.channel_id)}`;
				written += 1;
				continue;
			}
			const answer = check(raw);
			if (!answer) {
				skipped += 1;
				continue;
			}
			await write(row, answer);
			written += 1;
		}
		console.log(`${file}: applied`);
	}
	console.log(`applied ${written} answer(s), skipped ${skipped}`);
	if (!files.length) console.log(`no batch-*.out.json in ${dir}`);
}

if (exportDir) {
	await exportBatches(rows, exportDir);
} else if (applyDir) {
	await applyAnswers(applyDir);
} else {
	let done = 0;
	let failed = 0;
	for (const row of rows) {
		const label = row.username ?? String(row.channel_id);
		try {
			const answer = dryRun ? null : await ask(row);
			if (answer) {
				await write(row, answer);
				done += 1;
				console.log(
					`${done}/${rows.length} ${label}: ${answer.category} · rel ${answer.reliability} · fact ${answer.factuality}${answer.latin_name ? ` · ${answer.latin_name}` : ''}`
				);
			} else if (dryRun) {
				console.log(
					`--- ${label}: would ask (${prompt(row).length} chars)\n${prompt(row).slice(0, 400)}…`
				);
			} else {
				failed += 1;
				console.log(`${label}: unusable answer, skipped`);
			}
		} catch (error) {
			failed += 1;
			console.log(`${label}: ${(error as Error).message}`);
		}
	}
	console.log(`finished: ${done} written, ${failed} skipped of ${rows.length}`);
}
await sql.close();
