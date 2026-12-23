/** A busy Newsmix for the dev sandbox.
 *
 * The fixtures in `fakeDataApi.ts` are two channels and a long tail without figures: right for
 * tests, but most of a page stays empty while browsing. This catalogue has about 240 invented
 * channels from many countries that quote each other, with audiences, kinds, activity and a
 * moderation queue. Everything comes from one seed, so two starts show the same world.
 */
import { overviewJson, type Handler, NEWSMIX_SOURCES } from './fakeDataApi.js';

/** Repeatable numbers between 0 and 1. */
function dice(seed: number) {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
	};
}

const flag = (code: string) =>
	String.fromCodePoint(...[...code].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));

/** Country, how many channels, their languages (name and code), and places for their names. */
const COUNTRIES: [string, number, [string, string][], string[]][] = [
	[
		'UA',
		54,
		[
			['Ukrainian', 'uk'],
			['Ukrainian', 'uk'],
			['English', 'en'],
			['Russian', 'ru']
		],
		['Kyiv', 'Kharkiv', 'Dnipro', 'Odesa', 'Lviv', 'Sumy', 'Kherson', 'Poltava']
	],
	['RU', 40, [['Russian', 'ru']], ['Belgorod', 'Kursk', 'Volga', 'Ural', 'Neva', 'Kuban']],
	['US', 20, [['English', 'en']], ['Potomac', 'Atlantic', 'Prairie', 'Pacific']],
	['DE', 24, [['German', 'de']], ['Spree', 'Elbe', 'Rhein', 'Alpen']],
	['GB', 18, [['English', 'en']], ['Thames', 'Channel', 'Highland']],
	['PL', 14, [['Polish', 'pl']], ['Wisła', 'Bałtyk', 'Tatry']],
	[
		'IL',
		12,
		[
			['Hebrew', 'he'],
			['English', 'en']
		],
		['Negev', 'Carmel']
	],
	['TR', 10, [['Turkish', 'tr']], ['Bosphorus', 'Anadolu']],
	['FR', 10, [['French', 'fr']], ['Seine', 'Bretagne']],
	['SY', 9, [['Arabic', 'ar']], ['Euphrates', 'Aleppo']],
	['IR', 7, [['Persian', 'fa']], ['Alborz', 'Caspian']],
	['LB', 6, [['Arabic', 'ar']], ['Cedar']],
	['FI', 5, [['Finnish', 'fi']], ['Karelia']],
	['LT', 5, [['Lithuanian', 'lt']], ['Baltic']],
	['SD', 4, [['Arabic', 'ar']], ['Nile']],
	['CN', 4, [['Chinese', 'zh']], ['Yangtze']]
];

/** What a channel calls itself, its kind and how loud such channels usually are. */
const KINDS: [string, string, number][] = [
	['Dispatch', 'news', 1],
	['Monitor', 'osint', 0.8],
	['Front Notes', 'milblog', 1.3],
	['Wire', 'media', 2.2],
	['Brief', 'aggregator', 0.9],
	['Map Room', 'osint', 1.1],
	['Observer', 'analysis', 0.6],
	['Defence Office', 'government', 1.6],
	['Radar', 'milblog', 0.7],
	['Reader', 'aggregator', 0.4],
	['Desk', 'news', 0.7],
	['Memes', 'memes', 0.5]
];

const TOPICS: Record<string, string[]> = {
	news: ['front line', 'politics', 'energy'],
	osint: ['geolocation', 'satellite images', 'equipment losses'],
	milblog: ['front line', 'drones', 'artillery'],
	media: ['politics', 'economy', 'society'],
	aggregator: ['breaking news', 'air raid alerts'],
	analysis: ['strategy', 'logistics', 'sanctions'],
	government: ['daily report', 'air defence', 'mobilisation'],
	memes: ['humour']
};

interface BusyChannel {
	row: Record<string, unknown>;
	id: number;
	code: string;
	/** How often others quote it, relative to the rest. */
	pull: number;
	subscribers: number | null;
	perDay: number;
	posts: number;
}

const now = () => Math.floor(Date.now() / 1000);
const roll = dice(20_261_223);
const between = (low: number, high: number) => low + roll() * (high - low);
const pick = <T>(list: readonly T[]) => list[Math.floor(roll() * list.length)];

const channels: BusyChannel[] = [];
const taken = new Map<string, number>();
let nextId = 1000;
for (const [code, count, languages, places] of COUNTRIES) {
	for (let i = 0; i < count; i++) {
		const [suffix, category, loud] = KINDS[(i + Math.floor(i / KINDS.length)) % KINDS.length];
		const place = places[i % places.length];
		// The same words come round again: number them, two channels never share a name.
		const again = (taken.get(`${place} ${suffix}`) ?? 0) + 1;
		taken.set(`${place} ${suffix}`, again);
		const name = `${place} ${suffix}${again > 1 ? ` ${again}` : ''}`;
		const [language, languageCode] = languages[i % languages.length];
		const size = Math.exp(between(6.2, 12.4)) * loud;
		const perDay = Math.round(between(0.6, 6) * between(1, 6) * loud * 10) / 10;
		const quiet = roll() < 0.08;
		const hidden = nextId % 23 === 0;
		// Every fourth channel writes its name in its own script, with a Latin label beside it.
		const native = { uk: 'Новини', ru: 'Вести', ar: 'أخبار', he: 'חדשות', fa: 'اخبار', zh: '新闻' }[
			languageCode
		];
		channels.push({
			id: nextId,
			code,
			pull: Math.pow(roll(), 3) * loud * (category === 'memes' ? 0.1 : 1) + 0.01,
			subscribers: roll() < 0.06 ? null : Math.round(size),
			perDay: quiet ? 0 : perDay,
			posts: Math.round(perDay * between(80, 700)),
			row: {
				channelid: nextId,
				channelname: native && i % 4 === 1 ? `${native} ${place}` : name,
				displayname: native && i % 4 === 1 ? name : null,
				// Some channels are private: no handle, only an invite link.
				username: hidden
					? null
					: `${name}`
							.normalize('NFD')
							.replace(/[^A-Za-z0-9]+/g, '_')
							.toLowerCase(),
				bias:
					flag(code) +
					(roll() < 0.05 ? flag(pick(['UA', 'US', 'DE'].filter((c) => c !== code))) : ''),
				language,
				invite: hidden ? `mockinvite${nextId}` : null,
				avatarfileid: null,
				description:
					i % 3 ? `Reports and pictures around ${place}, checked before they go out.` : null,
				rating: null,
				reliability: roll() < 0.35 ? Math.ceil(roll() * 5) : null,
				isactive: !quiet,
				isspread: roll() < 0.4,
				destinationname: null,
				accountname: null,
				category: roll() < 0.5 ? category : null,
				suggestedcategory: category,
				suggested_category: category,
				official: category === 'government' ? true : null,
				topics: JSON.stringify(TOPICS[category] ?? []),
				post_languages: JSON.stringify([
					{ code: languageCode, share: 0.92 },
					...(languageCode === 'en' ? [] : [{ code: 'en', share: 0.08 }])
				])
			}
		});
		nextId++;
	}
}
for (const [index, row] of NEWSMIX_SOURCES.entries()) {
	channels.unshift({
		id: row.channelid,
		code: 'UA',
		pull: 2.4 - index,
		subscribers: index ? 8_400 : 126_000,
		perDay: index ? 4.2 : 18.5,
		posts: index ? 2_310 : 12_480,
		row: {
			...row,
			bias: flag('UA'),
			category: index ? 'osint' : 'news',
			topics: JSON.stringify(TOPICS[index ? 'osint' : 'news'])
		}
	});
}

/** Who quotes whom: mostly neighbours from the same country, and the loud ones everywhere. */
const edges: {
	citingid: number;
	citedid: number;
	weight: number;
	forwards: number;
	mentions: number;
}[] = [];
const total = channels.reduce((sum, channel) => sum + channel.pull, 0);
for (const from of channels) {
	const near = channels.filter((channel) => channel.code === from.code && channel !== from);
	const nearTotal = near.reduce((sum, channel) => sum + channel.pull, 0);
	const cited = new Set<number>();
	const wanted = Math.floor(1 + Math.pow(roll(), 2) * 9);
	for (let i = 0; i < wanted; i++) {
		const pool = roll() < 0.82 && near.length ? near : channels;
		let left = roll() * (pool === near ? nearTotal : total);
		const to = pool.find((channel) => (left -= channel.pull) <= 0);
		if (!to || to === from || cited.has(to.id)) continue;
		cited.add(to.id);
		const forwards = Math.floor(Math.pow(roll(), 3) * 40);
		const mentions = 1 + Math.floor(Math.pow(roll(), 3) * 14);
		edges.push({
			citingid: from.id,
			citedid: to.id,
			weight: forwards + mentions,
			forwards,
			mentions
		});
	}
}

const signals = channels
	.filter((channel) => channel.perDay > 0)
	.map((channel) => {
		const posts = Math.round(channel.perDay * 14);
		return {
			channelId: channel.id,
			posts,
			corroborated: Math.round(posts * between(0.1, 0.85)),
			sourced: Math.round(posts * between(0.02, 0.6)),
			windowDays: 14,
			computedAt: 0,
			subscribers: channel.subscribers,
			postsPerDay: channel.perDay,
			forwardShare: Math.round(between(0, 0.7) * 100) / 100,
			/** Seconds since the latest post. */
			ago: Math.round((86_400 / channel.perDay) * between(0.05, 1.4))
		};
	});

/** Subscriber counts of our own channels, one value a day. */
const OWN: [string, number, number][] = [
	['newsmix_ukraine', 48_200, 41],
	['newsmix_russia', 31_900, -12],
	['newsmix_middleeast', 22_400, 63],
	['newsmix_de', 17_800, 9],
	['newsmix_asia', 6_150, 24],
	['newsmix_africa', 3_020, 4]
];

const ownName = (username: string) =>
	username.replace(/^newsmix_(.)/, (_, first: string) => `Newsmix ${first.toUpperCase()}`);

/** Like the real API, a channel names its feed and its account, but not their ids. */
for (const [index, { row }] of channels.entries()) {
	if (!row.isspread) continue;
	row.destinationname = ownName(OWN[index % OWN.length][0]);
	row.accountname = 'Collector 1';
}

/** Channels that the sources cite, but nobody collects. */
const OUTSIDE = Array.from({ length: 9 }, (_, i) => ({
	channelId: 7_000 + i,
	username: i % 4 === 3 ? null : `outsider_${i + 1}`,
	title: ['Harbour Lights', 'Night Convoy', 'Signal Hill', 'Quiet Border', 'Rail Spotter'][i % 5],
	forwards: 210 - i * 21,
	mentions: 64 - i * 6,
	sources: 31 - i * 3
}));

/** What the network knows beyond the catalogue: those channels with who cites them, and our
 *  own channels with the sources that Newsmix forwards into them. */
function surroundings() {
	const throwDice = dice(4_711);
	const active = channels.filter((channel) => channel.perDay > 0);
	const some = (count: number) => {
		const found = new Set<BusyChannel>();
		while (found.size < count) found.add(active[Math.floor(throwDice() * active.length)]);
		return [...found];
	};
	const stranger = (channelid: number, channelname: string, username: string | null) => ({
		channelid,
		channelname,
		displayname: null,
		username,
		bias: null,
		language: null,
		isactive: false
	});
	return {
		rows: [
			...OUTSIDE.map((channel) => ({
				...stranger(channel.channelId, channel.title, channel.username),
				tracked: false
			})),
			...OWN.map(([username], i) => stranger(900 + i, ownName(username), username))
		],
		edges: OUTSIDE.flatMap((channel) =>
			some(channel.sources).map((from) => {
				const forwards = Math.ceil((channel.forwards / channel.sources) * throwDice() * 2);
				const mentions = Math.round((channel.mentions / channel.sources) * throwDice() * 2);
				return {
					citingid: from.id,
					citedid: channel.channelId,
					weight: forwards + mentions,
					forwards,
					mentions
				};
			})
		),
		routes: OWN.flatMap((_, i) =>
			some(14 - i * 2).map((from) => ({
				fromid: from.id,
				toid: 900 + i,
				forwards: Math.ceil(from.perDay * (4 + throwDice() * 20))
			}))
		)
	};
}
const around = surroundings();

const ranked = (list: BusyChannel[], posts: (channel: BusyChannel) => number) =>
	list
		.map((channel) => ({
			channelId: channel.id,
			name: String(channel.row.displayname ?? channel.row.channelname),
			username: channel.row.username,
			bias: channel.row.bias,
			posts: posts(channel)
		}))
		.sort((a, b) => b.posts - a.posts)
		.slice(0, 10);

/** Posts per full day: quieter weekends, a slow rise and now and then a loud day. */
function daily(days: number) {
	const today = Math.floor(now() / 86_400);
	return Array.from({ length: days || 610 }, (_, i) => {
		const day = today - (days || 610) + i;
		const throwDice = dice(day);
		const weekday = (day + 3) % 7;
		const usual = 1_900 + (day - today) * 0.9;
		const loud = throwDice() > 0.955 ? 1.55 : 1;
		const quiet = weekday === 6 ? 0.72 : weekday === 5 ? 0.84 : 1;
		const posts = Math.round(usual * quiet * loud * (0.9 + throwDice() * 0.2));
		return {
			day: day * 86_400,
			posts,
			forwards: Math.round(posts * (0.22 + throwDice() * 0.1))
		};
	});
}

/** The last 24 full hours: little at night, most in the evening. */
function hourly() {
	const end = Math.floor(now() / 3_600) * 3_600;
	return Array.from({ length: 24 }, (_, i) => {
		const hour = end - (24 - i) * 3_600;
		const clock = (hour / 3_600) % 24;
		const throwDice = dice(hour / 3_600);
		const posts = Math.round(
			(78 - 58 * Math.cos(((clock - 4) / 24) * 2 * Math.PI)) * (0.85 + throwDice() * 0.3)
		);
		return { hour, posts, forwards: Math.round(posts * (0.2 + throwDice() * 0.15)) };
	});
}

function overview(days: number) {
	const base = overviewJson();
	const day = Math.floor(now() / 86_400) * 86_400;
	const active = channels.filter((channel) => channel.perDay > 0);
	const count = (values: string[]) =>
		[...Map.groupBy(values, (value) => value)]
			.map(([value, list]) => ({ value, sources: list.length }))
			.sort((a, b) => b.sources - a.sources);
	return {
		...base,
		daily: daily(days),
		hourly: days === 1 ? hourly() : [],
		regions: base.regions.map((region) =>
			region.region === 'UA'
				? { ...region, sources: 58, active: 54, posts: 15_310, weeks: [3_640, 3_810, 3_720, 4_140] }
				: region
		),
		sources: {
			total: channels.length,
			active: active.length,
			regions: 16,
			rated: 84,
			official: 19
		},
		languages: count(channels.map((channel) => String(channel.row.language))).map(
			({ value, sources }) => ({ language: value, sources })
		),
		categories: count(channels.map((channel) => String(channel.row.suggestedcategory ?? ''))).map(
			({ value, sources }) => ({ category: value, sources })
		),
		posts: { total: 1_204_800, forwarded: 86_310 },
		reach: {
			profiled: channels.filter((channel) => channel.subscribers != null).length,
			subscribers: channels.reduce((sum, channel) => sum + (channel.subscribers ?? 0), 0),
			forwardShare: 0.27
		},
		feeds: OWN.map(([name], i) => ({
			channelId: 900 + i,
			name: ownName(name),
			posts: 9_400 - i * 1_510,
			sources: 41 - i * 6
		})),
		topRecent: ranked(active, (channel) => Math.round(channel.perDay * Math.max(1, days || 30))),
		topAll: ranked(channels, (channel) => channel.posts),
		untracked: OUTSIDE,
		citations: {
			links: edges.length,
			mentions: edges.reduce((sum, edge) => sum + edge.weight, 0),
			cited: new Set(edges.map((edge) => edge.citedid)).size
		},
		subscribers: Object.fromEntries(
			OWN.map(([name, size, growth]) => [
				name,
				Array.from({ length: 30 }, (_, i) => [
					day - (29 - i) * 86_400,
					Math.round(size + (i - 29) * growth + Math.sin(i * 1.7) * growth * 1.5)
				])
			])
		)
	};
}

/** A channel's collected posts in the buckets of `range`, newest first. */
function history(id: number, range: string) {
	const step = { '24h': 3_600, '7d': 86_400, '30d': 86_400, '1y': 7 * 86_400 }[range];
	const throwDice = dice(id * 7 + range.length);
	const daily = channels.find((channel) => channel.id === id)?.perDay ?? 60;
	const bucket = (at: number, days: number, i: number) => {
		const posts = Math.max(
			0,
			Math.round(daily * days * (0.6 + throwDice() * 0.8) * (1 + Math.sin(i / 3) * 0.25))
		);
		const image = Math.round(posts * 0.3);
		const video = Math.round(posts * (0.1 + throwDice() * 0.2));
		return { month: at, posts, media: { text: posts - image - video, image, video, gif: 0 } };
	};
	if (step) {
		const length = { '24h': 24, '7d': 7, '30d': 30, '1y': 52 }[range] ?? 24;
		const unit = step === 7 * 86_400 ? 86_400 : step;
		const latest = Math.floor(now() / unit) * unit;
		// Weeks start on Monday, like date_trunc('week').
		const end = step === 7 * 86_400 ? latest - ((latest / 86_400 + 3) % 7) * 86_400 : latest;
		return Array.from({ length }, (_, i) => bucket(end - i * step, step / 86_400, i));
	}
	const today = new Date();
	return Array.from({ length: 27 }, (_, i) => {
		const at = Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1) / 1000;
		return bucket(at, 30, i);
	}).reverse();
}

function engagement(id: number) {
	const rate = (seed: number) => {
		const throwDice = dice(seed);
		const err = Math.round((3 + throwDice() * 38) * 10) / 10;
		return {
			posts: 12 + Math.floor(throwDice() * 40),
			err,
			err24: Math.round(err * (0.55 + throwDice() * 0.35) * 10) / 10,
			er: Math.round((0.3 + throwDice() * 5) * 10) / 10
		};
	};
	if (!id) {
		return {
			days: 30,
			channels: channels
				.filter((channel) => channel.subscribers != null && channel.perDay > 1)
				.slice(0, 90)
				.map((channel) => ({
					channelId: channel.id,
					name: String(channel.row.displayname ?? channel.row.channelname),
					username: channel.row.username,
					bias: channel.row.bias,
					subscribers: channel.subscribers,
					...rate(channel.id)
				}))
		};
	}
	const day = Math.floor(now() / 86_400) * 86_400;
	const channel = channels.find((item) => item.id === id);
	const size = channel?.subscribers ?? 5_000;
	const throwDice = dice(id);
	// The days scatter around the figures the ranking gives for the channel.
	const usual = rate(id);
	const around = (percent: number) => (size * percent * (0.7 + throwDice() * 0.6)) / 100;
	return {
		channelId: id,
		days: 30,
		series: Array.from({ length: 30 }, (_, i) => ({
			day: day - (30 - i) * 86_400,
			posts: Math.max(1, Math.round((channel?.perDay ?? 5) * (0.6 + throwDice()))),
			viewed: 4,
			views: Math.round(around(usual.err) * 4),
			interactions: Math.round((around(usual.err) * usual.er * 4) / 100),
			sampled24: 3,
			views24: Math.round(around(usual.err24) * 3),
			subscribers: Math.round(size * (0.97 + i * 0.001))
		})),
		since: day - 30 * 86_400,
		since24: day - 30 * 86_400,
		summary: {
			week: { current: usual, previous: rate(id + 2) },
			month: { current: usual, previous: rate(id + 3) }
		}
	};
}

/** Answers given in this sandbox; null is a suggestion that was taken back. A restart brings the
 *  whole queue back. */
const answered = new Map<string, { status: string; reviewedat: string } | null>();

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
/** An edit that leaves everything as it is. */
const UNTOUCHED = {
	channelname: null,
	username: null,
	bias: null,
	invite: null,
	avatar: null,
	bloats: null
};
/** Text filters in use; the edit of the channel keeps one, drops one and adds one. */
const FILTERS: Record<number, string[]> = { 1_010: ['Join us', 'Our partner channel'] };

/** What waits for a moderator: three new channels and four corrections of different kinds. */
function queue(status: string) {
	const person = (name: string | null) => ({ userid: `user-${name}`, userusername: name });
	const creations = [
		{
			id: 1,
			channelid: null,
			channelname: 'Harbour Lights',
			username: 'harbour_lights',
			bias: flag('GB'),
			invite: null,
			avatar: null,
			bloats: '["Subscribe to Harbour Lights"]',
			createdat: hoursAgo(3),
			...person('reader_one')
		},
		{
			id: 2,
			channelid: 7_100,
			channelname: 'Night Convoy',
			username: '',
			bias: flag('PL') + flag('UA'),
			invite: 'mockinvite7100',
			avatar: null,
			bloats: null,
			createdat: hoursAgo(31),
			...person(null)
		},
		{
			id: 3,
			channelid: 1_006,
			channelname: 'Sent in twice',
			username: 'sent_in_twice',
			bias: flag('UA'),
			invite: null,
			avatar: null,
			bloats: null,
			createdat: hoursAgo(80),
			...person('mapfan')
		}
	];
	const edits = [
		{
			id: 11,
			channelid: 42,
			...UNTOUCHED,
			channelname: 'Front Report Daily',
			...person('reader_two')
		},
		{ id: 12, channelid: 1_003, ...UNTOUCHED, bias: flag('PL') + flag('UA'), ...person('mapfan') },
		{
			id: 13,
			channelid: 1_010,
			...UNTOUCHED,
			username: 'moved_handle',
			bloats: '["Join us","More at our second channel"]',
			...person('reader_one')
		},
		// The channel went private: no handle any more, an invite link instead.
		{
			id: 14,
			channelid: 1_014,
			...UNTOUCHED,
			username: '',
			invite: 'mockinvite1014',
			...person('mapfan')
		}
	].map((edit, i) => ({ ...edit, createdat: hoursAgo(5 + i * 20) }));

	const left = <T extends { id: number }>(kind: string, rows: T[]) =>
		rows
			.filter((row) => answered.get(`${kind}${row.id}`) !== null)
			.map((row) => ({ ...row, status: 'pending', ...answered.get(`${kind}${row.id}`) }))
			.filter((row) => status === 'all' || row.status === status);
	return { creations: left('creation', creations), edits: left('edit', edits) };
}

/** What the signed-in member of the sandbox suggested: two that wait, one of each answer. */
function submissions() {
	const own = (id: number, hours: number, status: string) => ({
		id,
		userid: 'dev-pro',
		status,
		createdat: hoursAgo(hours),
		reviewedat: status === 'pending' ? null : hoursAgo(hours - 20)
	});
	return {
		creations: [
			{ ...own(21, 5, 'pending'), channelid: 7_100, channelname: 'Night Convoy', username: '' },
			{ ...own(22, 300, 'approved'), channelid: 1_004, channelname: 'Accepted', username: '' }
		],
		edits: [
			{ ...own(31, 28, 'pending'), channelid: 1_003, ...UNTOUCHED, bias: flag('PL') },
			{ ...own(32, 500, 'rejected'), channelid: 1_010, ...UNTOUCHED, channelname: 'Other name' }
		]
	};
}

/** Decisions about suggestions. What an approval writes to the catalogue is accepted, not kept. */
function decide(url: URL, request: Request): Response | Promise<Response> | undefined {
	const kind = { '/newsmix/pending-edit': 'edit', '/newsmix/pending-creation': 'creation' }[
		url.pathname
	];
	if (!kind) {
		const writes = url.pathname === '/newsmix/source' || url.pathname === '/newsmix/bloats';
		return writes ? Response.json({ ok: true }) : undefined;
	}
	if (request.method === 'DELETE') answered.set(`${kind}${url.searchParams.get('id')}`, null);
	if (request.method !== 'PATCH') return Response.json({ ok: true });
	return request
		.clone()
		.json()
		.then(({ id, status }: { id: number; status?: string }) => {
			if (status) answered.set(`${kind}${id}`, { status, reviewedat: new Date().toISOString() });
			return Response.json({ ok: true });
		});
}

/** Answers for the Newsmix endpoints; everything else falls through to the plain fake. */
export const busyNewsmix: Handler = (url, request) => {
	const query = url.searchParams;
	if (request.method !== 'GET') return decide(url, request);
	switch (url.pathname) {
		case '/newsmix/sources': {
			const id = Number(query.get('id') ?? 0);
			const name = (query.get('name') ?? '').toLowerCase();
			return Response.json({
				sources: channels
					.filter(
						(channel) =>
							(!id || channel.id === id) &&
							(!name || String(channel.row.channelname).toLowerCase().includes(name)) &&
							(query.get('active') !== 'true' || channel.row.isactive)
					)
					.map((channel) => channel.row)
			});
		}
		case '/newsmix/network':
			return Response.json({
				channels: [...channels.map((channel) => channel.row), ...around.rows],
				edges: [...edges, ...around.edges],
				routes: around.routes,
				stats: channels.map((channel) => ({ channelid: channel.id, posts: channel.posts })),
				signals: signals.map(({ ago, ...signal }) => ({
					...signal,
					computedAt: now() - 1_800,
					lastPostAt: now() - ago
				}))
			});
		case '/newsmix/overview':
			return Response.json(overview(Number(query.get('days') ?? 0)));
		case '/newsmix/engagement':
			return Response.json(engagement(Number(query.get('channelId') ?? 0)));
		case '/newsmix/history':
			return Response.json({
				months: history(Number(query.get('channelId') ?? 0), query.get('range') ?? '')
			});
		case '/newsmix/destinations':
			return Response.json({
				destinations: OWN.map(([name], i) => ({ channelid: 900 + i, name: ownName(name) }))
			});
		case '/newsmix/pending':
			return Response.json(queue(query.get('status') ?? 'pending'));
		case '/newsmix/submissions':
			return Response.json(submissions());
		case '/newsmix/bloats':
			return Response.json({ patterns: FILTERS[Number(query.get('channelId'))] ?? [] });
	}
	return undefined;
};
