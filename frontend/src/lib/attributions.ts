/**
 * What MilitärNews is built from: open data, libraries and programs, with their licences.
 * `tests/frontend/attributions.test.ts` compares the list with the packages the site imports, the
 * crates of the backend and the Python libraries, so none is missing and none stays for longer
 * than it is used.
 */
import type { Words } from './geo/words.js';

/** Where each licence can be read; some data only asks for a credit in its own words. */
export const LICENSES = {
	MIT: 'https://opensource.org/license/mit',
	'Apache-2.0': 'https://www.apache.org/licenses/LICENSE-2.0',
	'BSD-3-Clause': 'https://opensource.org/license/bsd-3-clause',
	ISC: 'https://opensource.org/license/isc-license',
	'MPL-2.0': 'https://www.mozilla.org/MPL/2.0/',
	'LGPL-2.1': 'https://www.gnu.org/licenses/old-licenses/lgpl-2.1.html',
	'LGPL-3.0': 'https://www.gnu.org/licenses/lgpl-3.0.html',
	'GPL-2.0': 'https://www.gnu.org/licenses/old-licenses/gpl-2.0.html',
	PostgreSQL: 'https://www.postgresql.org/about/licence/',
	'OFL-1.1': 'https://openfontlicense.org/',
	'CC0-1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
	'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
	'CC BY-SA 2.0': 'https://creativecommons.org/licenses/by-sa/2.0/',
	'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
	'ODbL 1.0': 'https://opendatacommons.org/licenses/odbl/1-0/',
	'Public domain': null,
	'Provider credits': null,
	'NASA open data': null
} as const satisfies Record<string, string | null>;
export type License = keyof typeof LICENSES;

/** Data first: it has to be named wherever a picture made from it is published. */
export const GROUPS = ['data', 'site', 'look', 'server'] as const;
export type Group = (typeof GROUPS)[number];

export interface Attribution {
	name: string;
	url: string;
	/** More than one: either applies, or one for the program and one for its data. */
	licenses: License[];
	/** What it does here. */
	note: Words;
	group: Group;
	/** Its names in `package.json`, `Cargo.toml` and `requirements.txt`. */
	npm?: string[];
	crates?: string[];
	pip?: string[];
}

export const ATTRIBUTIONS: Attribution[] = [
	// ── Maps and data ─────────────────────────────────────────────────────────
	{
		name: 'OpenStreetMap contributors',
		url: 'https://www.openstreetmap.org/copyright',
		licenses: ['ODbL 1.0'],
		note: {
			en: 'Streets, borders, places and buildings on the maps.',
			de: 'Straßen, Grenzen, Orte und Gebäude auf den Karten.',
			uk: 'Вулиці, кордони, населені пункти й будівлі на картах.'
		},
		group: 'data'
	},
	{
		name: 'OpenFreeMap and OpenMapTiles',
		url: 'https://openfreemap.org',
		licenses: ['MIT', 'CC BY 4.0'],
		note: {
			en: 'The maps in Geo and Intel, made from OpenStreetMap.',
			de: 'Die Karten in Geo und Intel, gemacht aus OpenStreetMap.',
			uk: 'Карти в Geo та Intel, створені з OpenStreetMap.'
		},
		group: 'data'
	},
	{
		name: 'Esri World Imagery',
		url: 'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9',
		licenses: ['Provider credits'],
		note: {
			en: 'Satellite map in Geo. Sources: Esri, Maxar, Earthstar Geographics and the GIS User Community.',
			de: 'Satellitenkarte in Geo. Quellen: Esri, Maxar, Earthstar Geographics und die GIS User Community.',
			uk: 'Супутникова карта в Geo. Джерела: Esri, Maxar, Earthstar Geographics і GIS User Community.'
		},
		group: 'data'
	},
	{
		name: 'OpenTopoMap',
		url: 'https://opentopomap.org',
		licenses: ['CC BY-SA 3.0'],
		note: {
			en: 'Terrain map in Geo, from OpenStreetMap and SRTM.',
			de: 'Geländekarte in Geo, aus OpenStreetMap und SRTM.',
			uk: 'Карта рельєфу в Geo, з OpenStreetMap і SRTM.'
		},
		group: 'data'
	},
	{
		name: 'NASA GIBS and FIRMS',
		url: 'https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api',
		licenses: ['NASA open data'],
		note: {
			en: 'Satellite picture of a day and heat seen from space, in Geo. We acknowledge the use of imagery from NASA’s Global Imagery Browse Services and data from FIRMS, both part of NASA’s Earth science data system.',
			de: 'Satellitenbild eines Tages und Hitze aus dem All, in Geo. Die Bilder kommen von den Global Imagery Browse Services der NASA, die Daten von FIRMS. Beide gehören zum Erddatensystem der NASA.',
			uk: 'Супутниковий знімок дня й тепло, видиме з космосу, у Geo. Знімки надає служба Global Imagery Browse Services, а дані – FIRMS; обидві належать до системи даних NASA про Землю.'
		},
		group: 'data'
	},
	{
		name: 'Tilezen terrain tiles',
		url: 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md',
		licenses: ['Provider credits'],
		note: {
			en: 'Relief in Geo, from SRTM, GMTED2010, ETOPO1, EU-DEM and other elevation models.',
			de: 'Relief in Geo, aus SRTM, GMTED2010, ETOPO1, EU-DEM und anderen Höhenmodellen.',
			uk: 'Рельєф у Geo, з SRTM, GMTED2010, ETOPO1, EU-DEM та інших моделей висот.'
		},
		group: 'data'
	},
	{
		name: 'adsb.lol',
		url: 'https://adsb.lol',
		licenses: ['ODbL 1.0'],
		note: {
			en: 'Positions of military aircraft in Geo, from a community network of receivers.',
			de: 'Positionen von Militärflugzeugen in Geo, aus einem gemeinschaftlichen Netz von Empfängern.',
			uk: 'Координати військових літаків у Geo, зі спільнотної мережі приймачів.'
		},
		group: 'data'
	},
	{
		name: 'OpenSeaMap',
		url: 'https://www.openseamap.org',
		licenses: ['CC BY-SA 2.0'],
		note: {
			en: 'Buoys, lights and harbours in Geo.',
			de: 'Bojen, Leuchtfeuer und Häfen in Geo.',
			uk: 'Буї, маяки й гавані в Geo.'
		},
		group: 'data'
	},
	{
		name: 'Photon by komoot',
		url: 'https://photon.komoot.io',
		licenses: ['Apache-2.0'],
		note: {
			en: 'Search for places in Geo, on OpenStreetMap data.',
			de: 'Ortssuche in Geo, auf Daten von OpenStreetMap.',
			uk: 'Пошук місць у Geo, на даних OpenStreetMap.'
		},
		group: 'data'
	},
	{
		name: 'Overpass API (private.coffee, OpenStreetMap France)',
		url: 'https://wiki.openstreetmap.org/wiki/Overpass_API',
		licenses: ['ODbL 1.0'],
		note: {
			en: 'Search for landmarks around a place in Geo.',
			de: 'Suche nach Landmarken rund um einen Ort in Geo.',
			uk: 'Пошук орієнтирів навколо місця в Geo.'
		},
		group: 'data'
	},
	{
		name: 'World Bank, World Development Indicators',
		url: 'https://datatopics.worldbank.org/world-development-indicators/',
		licenses: ['CC BY 4.0'],
		note: {
			en: 'Country figures in Intel. Military spending comes from SIPRI, the size of the armed forces from The Military Balance (IISS).',
			de: 'Länderzahlen in Intel. Die Militärausgaben stammen von SIPRI, die Truppenstärke aus The Military Balance (IISS).',
			uk: 'Показники країн в Intel. Військові витрати – за даними SIPRI, чисельність збройних сил – за The Military Balance (IISS).'
		},
		group: 'data'
	},
	{
		name: 'Natural Earth',
		url: 'https://www.naturalearthdata.com/about/terms-of-use/',
		licenses: ['Public domain'],
		note: {
			en: 'Outlines of the countries on the overview maps.',
			de: 'Umrisse der Länder auf den Übersichtskarten.',
			uk: 'Обриси країн на оглядових картах.'
		},
		group: 'data'
	},

	// ── The website ───────────────────────────────────────────────────────────
	{
		name: 'Svelte',
		url: 'https://svelte.dev',
		licenses: ['MIT'],
		note: {
			en: 'The parts every page is made of.',
			de: 'Die Bausteine jeder Seite.',
			uk: 'Складові кожної сторінки.'
		},
		group: 'site',
		npm: ['svelte', '@sveltejs/vite-plugin-svelte']
	},
	{
		name: 'SvelteKit',
		url: 'https://svelte.dev/docs/kit',
		licenses: ['MIT'],
		note: {
			en: 'Addresses, forms and the delivery of the pages.',
			de: 'Adressen, Formulare und Auslieferung der Seiten.',
			uk: 'Адреси, форми й доставка сторінок.'
		},
		group: 'site',
		npm: ['@sveltejs/kit', '@sveltejs/adapter-vercel']
	},
	{
		name: 'Vite',
		url: 'https://vite.dev',
		licenses: ['MIT'],
		note: {
			en: 'Puts the site together.',
			de: 'Setzt die Website zusammen.',
			uk: 'Збирає сайт.'
		},
		group: 'site',
		npm: ['vite']
	},
	{
		name: 'Tailwind CSS',
		url: 'https://tailwindcss.com',
		licenses: ['MIT'],
		note: { en: 'Layout and spacing.', de: 'Layout und Abstände.', uk: 'Розмітка й відступи.' },
		group: 'site',
		npm: ['tailwindcss', '@tailwindcss/vite']
	},
	{
		name: 'daisyUI',
		url: 'https://daisyui.com',
		licenses: ['MIT'],
		note: {
			en: 'Menus, dialogs and other controls.',
			de: 'Menüs, Dialoge und andere Bedienelemente.',
			uk: 'Меню, діалоги та інші елементи керування.'
		},
		group: 'site',
		npm: ['daisyui']
	},
	{
		name: 'Paraglide JS',
		url: 'https://inlang.com/m/gerre34r/library-inlang-paraglideJs',
		licenses: ['MIT'],
		note: {
			en: 'English, German and Ukrainian texts.',
			de: 'Texte auf Englisch, Deutsch und Ukrainisch.',
			uk: 'Тексти англійською, німецькою та українською.'
		},
		group: 'site',
		npm: ['@inlang/paraglide-js']
	},
	{
		name: 'TypeScript',
		url: 'https://www.typescriptlang.org',
		licenses: ['Apache-2.0'],
		note: {
			en: 'Finds mistakes before the site goes online.',
			de: 'Findet Fehler, bevor die Website online geht.',
			uk: 'Знаходить помилки до публікації сайту.'
		},
		group: 'site'
	},
	{
		name: 'MapLibre GL JS',
		url: 'https://maplibre.org',
		licenses: ['BSD-3-Clause'],
		note: {
			en: 'Draws the maps in Geo and Intel.',
			de: 'Zeichnet die Karten in Geo und Intel.',
			uk: 'Малює карти в Geo та Intel.'
		},
		group: 'site',
		npm: ['maplibre-gl']
	},
	{
		name: 'sharp',
		url: 'https://sharp.pixelplumbing.com',
		licenses: ['Apache-2.0'],
		note: {
			en: 'Pictures from Brand as PNG files.',
			de: 'Bilder aus Brand als PNG-Dateien.',
			uk: 'Зображення з Brand у форматі PNG.'
		},
		group: 'site',
		npm: ['sharp']
	},
	{
		name: 'opentype.js',
		url: 'https://opentype.js.org',
		licenses: ['MIT'],
		note: {
			en: 'Letter shapes in pictures from Brand.',
			de: 'Buchstabenformen in Bildern aus Brand.',
			uk: 'Форми літер на зображеннях із Brand.'
		},
		group: 'site',
		npm: ['opentype.js']
	},
	{
		name: 'wawoff2',
		url: 'https://github.com/fontello/wawoff2',
		licenses: ['MIT'],
		note: {
			en: 'Unpacks the fonts for pictures from Brand.',
			de: 'Entpackt die Schriften für Bilder aus Brand.',
			uk: 'Розпаковує шрифти для зображень із Brand.'
		},
		group: 'site',
		npm: ['wawoff2']
	},
	{
		name: 'AWS SDK for JavaScript',
		url: 'https://aws.amazon.com/sdk-for-javascript/',
		licenses: ['Apache-2.0'],
		note: {
			en: 'Stores channel pictures and thumbnails.',
			de: 'Legt Kanalbilder und Vorschaubilder ab.',
			uk: 'Зберігає зображення каналів і мініатюри.'
		},
		group: 'site',
		npm: ['@aws-sdk/client-s3', '@aws-sdk/s3-request-presigner']
	},
	{
		name: 'Valibot',
		url: 'https://valibot.dev',
		licenses: ['MIT'],
		note: {
			en: 'Checks what is typed into forms.',
			de: 'Prüft Eingaben in Formularen.',
			uk: 'Перевіряє введене у форми.'
		},
		group: 'site',
		npm: ['valibot']
	},
	{
		name: 'Superforms',
		url: 'https://superforms.rocks',
		licenses: ['MIT'],
		note: {
			en: 'The forms in Newsmix.',
			de: 'Die Formulare in Newsmix.',
			uk: 'Форми в Newsmix.'
		},
		group: 'site',
		npm: ['sveltekit-superforms']
	},
	{
		name: 'web-push',
		url: 'https://github.com/web-push-libs/web-push',
		licenses: ['MPL-2.0'],
		note: {
			en: 'Sends push notifications.',
			de: 'Verschickt Push-Nachrichten.',
			uk: 'Надсилає push-сповіщення.'
		},
		group: 'site',
		npm: ['web-push']
	},
	{
		name: 'Cally',
		url: 'https://wicky.nillia.ms/cally/',
		licenses: ['MIT'],
		note: { en: 'The calendar in Viz.', de: 'Der Kalender in Viz.', uk: 'Календар у Viz.' },
		group: 'site',
		npm: ['cally']
	},
	{
		name: 'Marked',
		url: 'https://marked.js.org',
		licenses: ['MIT'],
		note: {
			en: 'Turns the guides and legal texts into pages.',
			de: 'Macht aus den Anleitungen und Rechtstexten Seiten.',
			uk: 'Перетворює посібники й правові тексти на сторінки.'
		},
		group: 'site',
		npm: ['marked']
	},
	{
		name: 'highlight.js',
		url: 'https://highlightjs.org',
		licenses: ['BSD-3-Clause'],
		note: {
			en: 'Colours the code in the guides.',
			de: 'Färbt den Code in den Anleitungen.',
			uk: 'Підсвічує код у посібниках.'
		},
		group: 'site',
		npm: ['highlight.js']
	},
	{
		name: 'Mermaid',
		url: 'https://mermaid.js.org',
		licenses: ['MIT'],
		note: {
			en: 'Draws the diagrams in the guides.',
			de: 'Zeichnet die Schaubilder in den Anleitungen.',
			uk: 'Малює схеми в посібниках.'
		},
		group: 'site',
		npm: ['mermaid']
	},
	{
		name: 'unplugin-icons',
		url: 'https://github.com/unplugin/unplugin-icons',
		licenses: ['MIT'],
		note: {
			en: 'Brings the icons into the pages.',
			de: 'Bringt die Symbole in die Seiten.',
			uk: 'Додає піктограми на сторінки.'
		},
		group: 'site',
		npm: ['unplugin-icons']
	},

	// ── Icons and fonts ───────────────────────────────────────────────────────
	{
		name: 'Lucide',
		url: 'https://lucide.dev',
		licenses: ['ISC'],
		note: {
			en: 'The icons of the site.',
			de: 'Die Symbole der Website.',
			uk: 'Піктограми сайту.'
		},
		group: 'look',
		npm: ['@iconify-json/lucide']
	},
	{
		name: 'Simple Icons',
		url: 'https://simpleicons.org',
		licenses: ['CC0-1.0'],
		note: {
			en: 'The logos of X and Instagram.',
			de: 'Die Logos von X und Instagram.',
			uk: 'Логотипи X та Instagram.'
		},
		group: 'look',
		npm: ['@iconify-json/simple-icons']
	},
	{
		name: 'Fluent Emoji',
		url: 'https://github.com/microsoft/fluentui-emoji',
		licenses: ['MIT'],
		note: {
			en: 'Coloured pictograms.',
			de: 'Farbige Bildzeichen.',
			uk: 'Кольорові піктограми.'
		},
		group: 'look',
		npm: ['@iconify-json/fluent-emoji']
	},
	{
		name: 'Noto Sans',
		url: 'https://fonts.google.com/noto/specimen/Noto+Sans',
		licenses: ['OFL-1.1'],
		note: {
			en: 'Letters our own font lacks, in charts and pictures.',
			de: 'Buchstaben, die unserer Schrift fehlen, in Diagrammen und Bildern.',
			uk: 'Літери, яких бракує нашому шрифту, на діаграмах і зображеннях.'
		},
		group: 'look'
	},
	{
		name: 'Baloo 2',
		url: 'https://github.com/EkType/Baloo2',
		licenses: ['OFL-1.1'],
		note: {
			en: 'The lettering of WW3.',
			de: 'Der Schriftzug von WW3.',
			uk: 'Напис WW3.'
		},
		group: 'look'
	},

	// ── Bots and servers ──────────────────────────────────────────────────────
	{
		name: 'Tokio, axum, Tower and tracing',
		url: 'https://tokio.rs',
		licenses: ['MIT'],
		note: {
			en: 'The foundation of our servers.',
			de: 'Die Grundlage unserer Server.',
			uk: 'Основа наших серверів.'
		},
		group: 'server',
		crates: ['tokio', 'axum', 'tower', 'tower-http', 'tracing', 'tracing-subscriber']
	},
	{
		name: 'grammers',
		url: 'https://codeberg.org/Lonami/grammers',
		licenses: ['MIT', 'Apache-2.0'],
		note: {
			en: 'Reads public Telegram channels.',
			de: 'Liest öffentliche Telegram-Kanäle.',
			uk: 'Читає публічні канали Telegram.'
		},
		group: 'server',
		crates: ['grammers-client', 'grammers-session']
	},
	{
		name: 'libSQL',
		url: 'https://github.com/tursodatabase/libsql',
		licenses: ['MIT'],
		note: {
			en: 'Keeps the collector signed in to Telegram.',
			de: 'Hält den Sammler bei Telegram angemeldet.',
			uk: 'Зберігає вхід збирача в Telegram.'
		},
		group: 'server',
		crates: ['libsql']
	},
	{
		name: 'reqwest',
		url: 'https://github.com/seanmonstar/reqwest',
		licenses: ['MIT', 'Apache-2.0'],
		note: {
			en: 'Fetches web pages and pictures.',
			de: 'Ruft Webseiten und Bilder ab.',
			uk: 'Завантажує вебсторінки й зображення.'
		},
		group: 'server',
		crates: ['reqwest']
	},
	{
		name: 'scraper',
		url: 'https://github.com/rust-scraper/scraper',
		licenses: ['ISC'],
		note: {
			en: 'Picks the text out of web pages.',
			de: 'Holt den Text aus Webseiten.',
			uk: 'Дістає текст із вебсторінок.'
		},
		group: 'server',
		crates: ['scraper']
	},
	{
		name: 'whatlang',
		url: 'https://github.com/greyblake/whatlang-rs',
		licenses: ['MIT'],
		note: {
			en: 'Recognises the language of a post.',
			de: 'Erkennt die Sprache eines Beitrags.',
			uk: 'Визначає мову допису.'
		},
		group: 'server',
		crates: ['whatlang']
	},
	{
		name: 'PostgreSQL',
		url: 'https://www.postgresql.org',
		licenses: ['PostgreSQL'],
		note: { en: 'The database.', de: 'Die Datenbank.', uk: 'База даних.' },
		group: 'server'
	},
	{
		name: 'SQLx',
		url: 'https://github.com/launchbadge/sqlx',
		licenses: ['MIT', 'Apache-2.0'],
		note: {
			en: 'Talks to the database.',
			de: 'Spricht mit der Datenbank.',
			uk: 'Звертається до бази даних.'
		},
		group: 'server',
		crates: ['sqlx']
	},
	{
		name: 'Serde',
		url: 'https://serde.rs',
		licenses: ['MIT', 'Apache-2.0'],
		note: {
			en: 'Reads and writes data.',
			de: 'Liest und schreibt Daten.',
			uk: 'Читає й записує дані.'
		},
		group: 'server',
		crates: ['serde', 'serde_json', 'serde_with', 'toml']
	},
	{
		name: 'CLIP by OpenAI',
		url: 'https://github.com/openai/CLIP',
		licenses: ['MIT'],
		note: {
			en: 'Compares pictures and words in Viz.',
			de: 'Vergleicht Bilder und Wörter in Viz.',
			uk: 'Порівнює зображення та слова у Viz.'
		},
		group: 'server'
	},
	{
		name: 'ONNX Runtime and ort',
		url: 'https://github.com/pykeio/ort',
		licenses: ['MIT', 'Apache-2.0'],
		note: {
			en: 'Runs CLIP on our server.',
			de: 'Führt CLIP auf unserem Server aus.',
			uk: 'Виконує CLIP на нашому сервері.'
		},
		group: 'server',
		crates: ['ort']
	},
	{
		name: 'Tokenizers by Hugging Face',
		url: 'https://github.com/huggingface/tokenizers',
		licenses: ['Apache-2.0'],
		note: {
			en: 'Splits search words for CLIP.',
			de: 'Zerlegt Suchwörter für CLIP.',
			uk: 'Розбиває пошукові слова для CLIP.'
		},
		group: 'server',
		crates: ['tokenizers']
	},
	{
		name: 'Qdrant',
		url: 'https://qdrant.tech',
		licenses: ['Apache-2.0'],
		note: {
			en: 'Finds similar pictures and passages.',
			de: 'Findet ähnliche Bilder und Textstellen.',
			uk: 'Знаходить схожі зображення й уривки.'
		},
		group: 'server',
		crates: ['qdrant-client']
	},
	{
		name: 'image and webp',
		url: 'https://github.com/image-rs/image',
		licenses: ['MIT', 'Apache-2.0'],
		note: {
			en: 'Opens and shrinks the pictures in Viz.',
			de: 'Öffnet und verkleinert die Bilder in Viz.',
			uk: 'Відкриває й зменшує зображення у Viz.'
		},
		group: 'server',
		crates: ['image', 'webp']
	},
	{
		name: 'FFmpeg',
		url: 'https://ffmpeg.org/legal.html',
		licenses: ['LGPL-2.1', 'GPL-2.0'],
		note: {
			en: 'Takes single pictures out of videos for Viz.',
			de: 'Holt Einzelbilder aus Videos für Viz.',
			uk: 'Бере окремі кадри з відео для Viz.'
		},
		group: 'server'
	},
	{
		name: 'Tesseract',
		url: 'https://github.com/tesseract-ocr/tesseract',
		licenses: ['Apache-2.0'],
		note: {
			en: 'Reads the text in pictures for Viz.',
			de: 'Liest den Text in Bildern für Viz.',
			uk: 'Читає текст на зображеннях для Viz.'
		},
		group: 'server'
	},
	{
		name: 'AWS SDK for Rust',
		url: 'https://github.com/awslabs/aws-sdk-rust',
		licenses: ['Apache-2.0'],
		note: {
			en: 'Stores the thumbnails of Viz.',
			de: 'Legt die Vorschaubilder von Viz ab.',
			uk: 'Зберігає мініатюри Viz.'
		},
		group: 'server',
		crates: ['aws-config', 'aws-sdk-s3']
	},
	{
		name: 'resvg, tiny-skia and fontdb',
		url: 'https://github.com/linebender/resvg',
		licenses: ['MIT', 'Apache-2.0', 'BSD-3-Clause'],
		note: {
			en: 'Draws pictures from templates.',
			de: 'Zeichnet Bilder aus Vorlagen.',
			uk: 'Малює зображення за шаблонами.'
		},
		group: 'server',
		crates: ['resvg', 'usvg', 'tiny-skia', 'fontdb']
	},
	{
		name: 'teloxide',
		url: 'https://github.com/teloxide/teloxide',
		licenses: ['MIT'],
		note: {
			en: 'The bot for the shared list of spammers.',
			de: 'Der Bot für die gemeinsame Liste von Spammern.',
			uk: 'Бот для спільного списку спамерів.'
		},
		group: 'server',
		crates: ['teloxide', 'teloxide-core']
	},
	{
		name: 'anyhow, chrono, regex and other small Rust crates',
		url: 'https://crates.io',
		licenses: ['MIT', 'Apache-2.0'],
		note: {
			en: 'Time, text patterns, checksums and error messages.',
			de: 'Zeit, Textmuster, Prüfsummen und Fehlermeldungen.',
			uk: 'Час, шаблони тексту, контрольні суми й повідомлення про помилки.'
		},
		group: 'server',
		crates: [
			'anyhow',
			'base64',
			'chrono',
			'dotenvy',
			'futures',
			'hex',
			'hmac',
			'libc',
			'openssl',
			'regex',
			'sha2',
			'tempfile',
			'thiserror',
			'tower_governor',
			'uuid'
		]
	},
	{
		name: 'python-telegram-bot',
		url: 'https://python-telegram-bot.org',
		licenses: ['LGPL-3.0'],
		note: {
			en: 'The bot that manages the adverts of Litfass.',
			de: 'Der Bot, der die Anzeigen von Litfass verwaltet.',
			uk: 'Бот, який керує оголошеннями Litfass.'
		},
		group: 'server',
		pip: ['python-telegram-bot']
	},
	{
		name: 'aiohttp',
		url: 'https://docs.aiohttp.org',
		licenses: ['Apache-2.0'],
		note: {
			en: 'Hands the adverts of Litfass to the bots.',
			de: 'Gibt die Anzeigen von Litfass an die Bots weiter.',
			uk: 'Передає оголошення Litfass ботам.'
		},
		group: 'server',
		pip: ['aiohttp']
	},
	{
		name: 'ptb-kit',
		url: 'https://github.com/militaernews/ptb-kit',
		licenses: ['MIT'],
		note: {
			en: 'Shared setup of our Python bots.',
			de: 'Gemeinsame Einrichtung unserer Python-Bots.',
			uk: 'Спільне налаштування наших ботів на Python.'
		},
		group: 'server',
		pip: ['ptbkit']
	}
];
