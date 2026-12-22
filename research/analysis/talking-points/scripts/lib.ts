// Shared helpers for the Telegram war-discourse study: a streaming CSV
// reader, multilingual tokenisation, stopwords, the war filter and helpers.

import { readFileSync } from 'node:fs';

export type Row = string[];

/** Streaming RFC 4180 CSV records from a byte stream (handles quoted
 *  fields with embedded commas, quotes and newlines). */
export async function* csvRecords(stream: AsyncIterable<Uint8Array>): AsyncGenerator<Row> {
	const decoder = new TextDecoder();
	let field = '';
	let row: Row = [];
	let inQuotes = false;
	let quotePending = false;

	const pushChar = (c: string): Row | undefined => {
		if (inQuotes) {
			if (quotePending) {
				quotePending = false;
				if (c === '"') {
					field += '"';
					return;
				}
				inQuotes = false;
				// fall through: c is handled as unquoted
			} else if (c === '"') {
				quotePending = true;
				return;
			} else {
				field += c;
				return;
			}
		}
		if (c === '"' && field === '') {
			inQuotes = true;
		} else if (c === ',') {
			row.push(field);
			field = '';
		} else if (c === '\n') {
			row.push(field);
			field = '';
			const done = row;
			row = [];
			return done;
		} else if (c !== '\r') {
			field += c;
		}
		return undefined;
	};

	for await (const chunk of stream) {
		const text = decoder.decode(chunk, { stream: true });
		for (let i = 0; i < text.length; i++) {
			const done = pushChar(text[i]);
			if (done) yield done;
		}
	}
	if (quotePending) quotePending = false;
	if (field !== '' || row.length > 0) {
		row.push(field);
		yield row;
	}
}

/** Raw byte chunks of a gzipped file, decompressed by the system zcat. */
export async function* gzChunks(path: string): AsyncGenerator<Uint8Array> {
	const proc = Bun.spawn(['zcat', path], { stdout: 'pipe', stderr: 'inherit' });
	for await (const chunk of proc.stdout as unknown as AsyncIterable<Uint8Array>) {
		yield chunk;
	}
	await proc.exited;
}

/** Records of a gzipped CSV file, skipping the header row. */
export async function* gzipRows(path: string): AsyncGenerator<Row> {
	let first = true;
	for await (const row of csvRecords(gzChunks(path))) {
		if (first) {
			first = false;
			continue;
		}
		yield row;
	}
}

const TOKEN_RE = /[\p{L}\p{N}][\p{L}\p{N}'’ʼ-]*/gu;

function words(list: string): Set<string> {
	return new Set(list.split(/\s+/).filter(Boolean));
}

// Function words and other high-frequency noise. Content words stay.
export const STOPWORDS: Set<string> = words(`
the a an and or but if then than that this these those is are was were be been being have has had
do does did will would can could may might must shall should of in on at to for from by with
without about as into over under after before between during through up down out off again
further once here there when where why how all any both each few more most other some such no
nor not only own same so too very just also now new one two three i you he she it we they me him
her us them my your his its our their mine yours hers ours theirs myself yourself himself herself
itself ourselves yourselves themselves what which who whom whose said says say according via per
like still already even ever never always often sometimes want wants wanted get got make made take
taken see seen know known think thought come came go went give given use used using however
therefore thus among yet upon within since while whether though although because until unless
across behind beyond near onto toward towards
и в во не что он на я с со как а то все она так его но да ты к у же вы за бы по только ее мне
было вот от меня еще нет о из ему теперь когда даже ну вдруг ли если уже или ни быть был него до
вас нибудь опять уж вам ведь там потом себя ничего ей может они тут где есть надо ней для мы
тебя их чем была сам чтоб без будто чего раз тоже себе под будет ж тогда кто этот того потому
этого какой совсем ним здесь этом один почти мой тем чтобы нее были куда зачем всех никогда
можно при наконец два об другой хоть после над больше тот через эти нас про всего них какая
много разве три эту моя впрочем хорошо свою этой перед иногда лучше чуть том нельзя такой им
более всегда конечно всю между также является стал стала были будет будут который которая
которые котором которой которым которую без
і в у на що з як а та до не за це від для по але ще вже також був була були є може який яка
які яке його її їх він вона вони ми ви я ти мене тебе нас вас там тут де коли чому якщо щоб тому
через після перед між над під без про при о об із зі лише тільки дуже багато мало один два три
цей ця це ці той та те ті свій своя своє свої весь вся все всі кожен інший інші новини
повідомляє повідомив повідомила стало відомо також може бути був була були буде будуть й і
der die das den dem des ein eine einen einem einer eines und oder aber wenn dann als wie was
wer wo warum wieso weshalb dass ob weil da doch schon noch nur auch nicht kein keine keinen
keinem keiner mit ohne für gegen über unter zwischen nach vor bei aus von zu zum zur im in am
an auf ist sind war waren sein seien habe hat hatten hatte haben wird werden wurde wurden kann
können könnte muss müssen soll sollen will wollen darf dürfen mag möchte ich du er sie es wir ihr
mich dich ihn uns euch mir dir ihm ihnen mein dein sein ihre unser euer dieser diese dieses
diesen diesem jener man sich etwas nichts alles viele mehr sehr so also denn mal ja nein bitte
danke
`);

// Posts that touch the Russia-Ukraine war. Broad on purpose: it is a filter
// for the discourse corpus, not a classifier.
export const WAR_RE =
	/(укра[їи]|украин|ки[єе]в|київ|kiev|kyiv|ukrain|росі[їя]|росси|russia|russland|путин|putin|путін|зелен|zelensk|selensk|войн|війн|военн|воєнн|спецоперац|\bсво\b|донбас|харьков|харків|kharkiv|херсон|kherson|запорож|zaporizh|мар[иі]упол|mariupol|бахмут|bakhmut|авдеев|авдіїв|покровск|покровськ|курск|курськ|kursk|нато|nato|дрон|дронов|бпла|ракет|обстрел|обстріл|бомб|bucha|буча|бучі|фронт|frontline|\bkrieg\b|russland|selenskyj)/iu;

export function isWar(text: string): boolean {
	return WAR_RE.test(text);
}

export function tokenize(text: string): string[] {
	const out: string[] = [];
	for (const m of text.toLowerCase().matchAll(TOKEN_RE)) {
		const t = m[0].replace(/^[-'’]+|[-'’]+$/g, '');
		if (t.length < 2) continue;
		if (STOPWORDS.has(t)) continue;
		if (/^\d+$/.test(t) && t.length < 3) continue;
		out.push(t);
	}
	return out;
}

/** Script and function-word based language guess for ru/uk/en/de.
 *  The collector's stored label is not reliable enough for a
 *  within-language comparison, so the study recomputes it. */
export function detectLang(text: string): string {
	const cyr = (text.match(/[\u0400-\u04FF]/g) ?? []).length;
	const lat = (text.match(/[A-Za-z]/g) ?? []).length;
	if (cyr >= lat && cyr > 0) {
		const ukChars = (text.match(/[іїєґІЇЄҐ]/g) ?? []).length;
		const ruChars = (text.match(/[ыэъёЫЭЪЁ]/g) ?? []).length;
		const ukW = (
			text.match(
				/\b(що|та|як|для|від|цей|ця|було|буде|також|але|після|через|між|дуже|може|року|області|напрямку|щодо|оборони|україни|україні|вже|ще|тільки|можна|треба|були|є|під|над|без|їх|її|його|він|вона|вони|ми|ви|це|той|чи|якщо|щоб|тому|коли|де|там|тут|які|який|яка|яке|свого|своєї|заявив|заявила|повідомив|повідомили|повідомляє|зараз|понад|близько|зокрема|більше|словами|має|проти|сили|війни|російські|українські|території|людей|ракети|годин)\b/giu
			) ?? []
		).length;
		const ruW = (
			text.match(
				/\b(что|как|для|от|этот|эта|было|будет|также|но|после|через|между|очень|может|года|области|направлении|россии|украины|уже|еще|только|можно|надо|были|есть|под|над|без|их|ее|его|он|она|они|мы|вы|это|тот|ли|если|чтобы|поэтому|когда|где|там|тут|которые|который|которая|которое|своего|своей|заявил|заявила|сообщил|сообщили|сообщает|сейчас|более|около|в частности|больше|словами|имеет|против|силы|войны|российские|украинские|территории|людей|ракеты|часов)\b/giu
			) ?? []
		).length;
		const ukScore = 2 * ukChars + ukW;
		const ruScore = 2 * ruChars + ruW;
		if (ukScore > ruScore) return 'uk';
		if (ruScore > ukScore) return 'ru';
		return 'und';
	}
	if (lat > 0) {
		const de = (
			text.match(
				/\b(der|die|das|und|nicht|ist|mit|für|auf|ein|eine|den|dem|des|zu|von|sich|auch|wird|werden|hat|haben|aber|bei|nach|aus|wie|als|noch|nur|ukraine|russland|krieg)\b/giu
			) ?? []
		).length;
		const en = (
			text.match(
				/\b(the|and|not|is|with|for|on|of|to|in|this|that|from|by|as|at|be|are|was|were|has|have|had|but|or|they|their|will|would|can|ukraine|russia|war)\b/giu
			) ?? []
		).length;
		if (de > en) return 'de';
		if (en > 0) return 'en';
	}
	return 'und';
}

export function yearOf(unixSeconds: number): number {
	return new Date(unixSeconds * 1000).getUTCFullYear();
}

/** Deterministic 32-bit hash, used for sampling without keeping all posts. */
export function hash(s: string): number {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}

/** Reservoir-style stratified sample: keep the k items with the smallest hash. */
export class Sample {
	private items: { h: number; row: Record<string, unknown> }[] = [];
	constructor(private k: number) {}
	add(h: number, row: Record<string, unknown>) {
		if (this.items.length < this.k) {
			this.items.push({ h, row });
			if (this.items.length === this.k) this.items.sort((a, b) => b.h - a.h);
		} else if (h < this.items[0].h) {
			this.items[0] = { h, row };
			this.items.sort((a, b) => b.h - a.h);
		}
	}
	final(): Record<string, unknown>[] {
		return this.items.map((i) => i.row);
	}
}

export function loadPanel(path: string): { username: string; camp: string; role: string }[] {
	return readFileSync(path, 'utf8')
		.split('\n')
		.slice(1)
		.filter((line) => line.trim())
		.map((line) => {
			const [username, camp, role] = line.split('\t');
			return { username, camp, role };
		});
}
