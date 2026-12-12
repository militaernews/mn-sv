import type { Component } from 'svelte';
import IconBookOpen from '~icons/lucide/book-open';
import IconScanEye from '~icons/lucide/scan-eye';
import IconRss from '~icons/lucide/rss';

export type Lang = 'de' | 'en';
export const LANGS: Lang[] = ['de', 'en'];

export { CONTACT, SUPPORT_USERNAME } from './site.js';

/** All MilitärNews channels: language editions, regional feeds and specials */
export interface Channel {
	flag: string;
	language: Record<Lang, string>;
	username: string;
	x?: string;
	url?: string;
	kind: 'language' | 'feed' | 'special';
}

export const CHANNELS: Channel[] = [
	{
		flag: '🇩🇪',
		language: { de: 'Deutsch', en: 'German' },
		username: 'MilitaerNews',
		x: 'MilitaernewsDE',
		kind: 'language'
	},
	{
		flag: '🇺🇸',
		language: { de: 'Englisch', en: 'English' },
		username: 'MilitaryNewsEN',
		x: 'MilitaryNewsEN',
		kind: 'language'
	},
	{
		flag: '🇹🇷',
		language: { de: 'Türkisch', en: 'Turkish' },
		username: 'MilitaryNewsTR',
		kind: 'language'
	},
	{
		flag: '🇮🇷',
		language: { de: 'Persisch', en: 'Persian' },
		username: 'MilitaryNewsFA',
		kind: 'language'
	},
	{
		flag: '🇷🇺',
		language: { de: 'Russisch', en: 'Russian' },
		username: 'MilitaryNewsRU',
		kind: 'language'
	},
	{
		flag: '🇧🇷',
		language: { de: 'Portugiesisch', en: 'Portuguese' },
		username: 'MilitaryNewsBR',
		kind: 'language'
	},
	{
		flag: '🇪🇸',
		language: { de: 'Spanisch', en: 'Spanish' },
		username: 'MilitaryNewsES',
		kind: 'language'
	},
	{
		flag: '🇫🇷',
		language: { de: 'Französisch', en: 'French' },
		username: 'MilitaryNewsFR',
		kind: 'language'
	},
	{
		flag: '🇮🇹',
		language: { de: 'Italienisch', en: 'Italian' },
		username: 'MilitaryNewsITA',
		kind: 'language'
	},
	{
		flag: '🇪🇬',
		language: { de: 'Arabisch', en: 'Arabic' },
		username: 'MilitaryNewsAR',
		kind: 'language'
	},
	{
		flag: '🇮🇩',
		language: { de: 'Indonesisch', en: 'Indonesian' },
		username: 'MilitaryNewsIDN',
		kind: 'language'
	},
	{
		flag: '🎭',
		language: { de: 'Memes', en: 'Memes' },
		username: 'MilitaerMemes',
		kind: 'special'
	},
	{
		flag: '🇺🇦',
		language: { de: 'Ukraine', en: 'Ukraine' },
		username: 'newsmix_ukraine',
		kind: 'feed'
	},
	{
		flag: '⛰️',
		language: { de: 'Kaukasus', en: 'Caucasus' },
		username: 'newsmix_kaukasus',
		kind: 'feed'
	},
	{
		flag: '🌍',
		language: { de: 'Afrika', en: 'Africa' },
		username: 'newsmix_afrika',
		kind: 'feed'
	},
	{
		flag: '🇮🇱',
		language: { de: 'Israel', en: 'Israel' },
		username: 'newsmix_israel',
		kind: 'feed'
	},
	{
		flag: '🌎',
		language: { de: 'Südamerika', en: 'South America' },
		username: 'newsmix_suedamerika',
		kind: 'feed'
	},
	{
		flag: '🌏',
		language: { de: 'Asien', en: 'Asia' },
		username: 'newsmix_asien',
		kind: 'feed'
	},
	{
		flag: '📸',
		language: { de: 'lage.bericht', en: 'lage.bericht' },
		username: 'lage.bericht',
		url: 'https://www.instagram.com/lage.bericht/',
		kind: 'special'
	},
	{
		flag: '📰',
		language: { de: 'IT & Technik', en: 'IT & tech' },
		username: 'blog_itisinteresting',
		kind: 'special'
	},
	{
		flag: '📈',
		language: { de: 'Finanzen', en: 'Finance' },
		username: 'FinanzPionier',
		kind: 'special'
	}
];

/** Channel metrics, derived from the channel list so they stay in sync */
export interface ChannelStat {
	label: Record<Lang, string>;
	value: string;
}

export const CHANNEL_STATS: ChannelStat[] = [
	{ label: { de: 'Kanäle gesamt', en: 'Channels total' }, value: String(CHANNELS.length) },
	{
		label: { de: 'Sprachausgaben', en: 'Language editions' },
		value: String(CHANNELS.filter((channel) => channel.kind === 'language').length)
	},
	{
		label: { de: 'Themen-Feeds', en: 'Topic feeds' },
		value: String(CHANNELS.filter((channel) => channel.kind === 'feed').length)
	},
	{
		label: { de: 'Auch auf X', en: 'Also on X' },
		value: String(CHANNELS.filter((channel) => channel.x).length)
	}
];

interface Text {
	name: string;
	audience: string;
	tagline: string;
	description: string;
	features: string[];
	cta: string;
}

export type ProjectKind = 'tool' | 'game' | 'bot' | 'guide';

export interface Project {
	id: string;
	kind: ProjectKind;
	/** An image in static/img, or an icon when the project has no picture */
	image?: string;
	icon?: Component;
	font?: 'baloo';
	href: string;
	/** Only usable when signed in; lists mark it with a lock. */
	requiresLogin?: boolean;
	text: Record<Lang, Text>;
}

export const PROJECTS: Project[] = [
	{
		id: 'newsmix',
		kind: 'tool',
		image: '/img/newsmix.svg',
		href: '/newsmix',
		text: {
			de: {
				name: 'Newsmix',
				audience: 'Für die Redaktion',
				tagline: 'Hunderte Nachrichtenkanäle, ein Feed je Region',
				description:
					'Newsmix liest rund um die Uhr Nachrichtenkanäle aus aller Welt mit, übersetzt jede Meldung ins Deutsche und sortiert sie in Kanäle nach Region und Thema: Ukraine, Naher Osten, Asien, Afrika, Kaukasus, Südamerika und mehr.',
				features: [
					'Meldungen auf Deutsch, Minuten nach dem Original',
					'Werbezeilen und Füllsel der Quellen sind schon entfernt',
					'Jede Meldung landet im Kanal ihrer Region',
					'Alle Quellen mit Einordnung auf einen Blick'
				],
				cta: 'Quellen ansehen'
			},
			en: {
				name: 'Newsmix',
				audience: 'For editors',
				tagline: 'Hundreds of news channels, one feed per region',
				description:
					'Newsmix follows news channels from all over the world around the clock, translates every report into German and sorts it into channels by region and topic: Ukraine, the Middle East, Asia, Africa, the Caucasus, South America and more.',
				features: [
					'Reports in German, minutes after the original',
					'Promo lines and filler from the sources already removed',
					'Every report lands in the channel for its region',
					'Every source and how it is rated, at a glance'
				],
				cta: 'Browse the sources'
			}
		}
	},
	{
		id: 'viz',
		kind: 'tool',
		image: '/img/viz.svg',
		href: '/viz',
		text: {
			de: {
				name: 'viz',
				audience: 'Für die Redaktion',
				tagline: 'Wo ist dieses Bild zuerst aufgetaucht?',
				description:
					'Lade ein Foto hoch oder beschreibe es in Worten: viz durchsucht die Kanäle und zeigt den frühesten Beitrag mit diesem Bild, mit Vorschau und Link zum Post. So lässt sich die Herkunft eines Bildes in Sekunden prüfen.',
				features: [
					'Findet auch zugeschnittene und neu komprimierte Kopien',
					'Suche per Foto oder per Beschreibung',
					'Durchsucht die gesamte Geschichte der Kanäle',
					'Neue Beiträge sind sofort auffindbar'
				],
				cta: 'viz öffnen'
			},
			en: {
				name: 'viz',
				audience: 'For editors',
				tagline: 'Where did this picture show up first?',
				description:
					'Upload a photo or describe it in words: viz searches the channels and shows the earliest post with that picture, with a preview and a link to the post. Checking where a picture comes from takes seconds.',
				features: [
					'Also finds cropped and re-compressed copies',
					'Search by photo or by description',
					'Covers the channels’ whole history',
					'New posts are searchable right away'
				],
				cta: 'Open viz'
			}
		}
	},
	{
		id: 'footer',
		kind: 'bot',
		image: '/img/footer.webp',
		href: 'https://t.me/nyx_footer_bot',
		text: {
			de: {
				name: 'Footer Bot',
				audience: 'Für Kanalbetreiber',
				tagline: 'Deine Signatur unter jedem Kanalbeitrag',
				description:
					'Mach den Bot zum Admin deines Kanals, und er setzt deinen Footer automatisch unter jeden neuen Beitrag, mit Links und Formatierung. So trägt jede Weiterleitung den Namen deines Kanals.',
				features: [
					'Eigener Footer für jeden deiner Kanäle',
					'Du bestimmst, welche Beiträge einen Footer bekommen',
					'Bei Bildergalerien nur einmal',
					'Einrichtung in zwei Minuten, direkt im Chat'
				],
				cta: 'Bot starten'
			},
			en: {
				name: 'Footer Bot',
				audience: 'For channel owners',
				tagline: 'Your signature under every channel post',
				description:
					'Make the bot an admin of your channel and it adds your footer to every new post, with links and formatting, so every forward still carries your channel’s name.',
				features: [
					'A footer of its own for each of your channels',
					'You choose which posts get a footer',
					'Albums get it only once',
					'Set up in two minutes, right in the chat'
				],
				cta: 'Start the bot'
			}
		}
	},
	{
		id: 'litfass',
		kind: 'tool',
		image: '/img/litfass.svg',
		href: '/litfass',
		text: {
			de: {
				name: 'litfass',
				audience: 'Für Werbende und Kanäle',
				tagline: 'Eigenwerbung ohne Werbenetzwerk',
				description:
					'Werbung für eigene Kanäle und Partner, verwaltet hier auf der Seite oder im Telegram-Bot und ausgespielt in Spielen, Mini Apps, Bots und Kanälen, die zum Inhalt passen. Ohne Tracking, ohne Cookies, ohne Profile.',
				features: [
					'Anzeigen nur dort, wo sie thematisch passen',
					'Als Karte, Banner oder Poster in deinen Farben',
					'Aufrufe, Klicks und Klickraten je Anzeige und Werbeplatz',
					'Klar als „Anzeige“ gekennzeichnet'
				],
				cta: 'Anzeigen verwalten'
			},
			en: {
				name: 'litfass',
				audience: 'For advertisers and channels',
				tagline: 'House adverts without an ad network',
				description:
					'Adverts for your own channels and partners, managed here on the site or in a Telegram bot and shown in games, Mini Apps, bots and channels whose content fits. No tracking, no cookies, no profiles.',
				features: [
					'Adverts only where the topic fits',
					'As a card, banner or poster in your colours',
					'Views, clicks and click rates per advert and placement',
					'Clearly labelled as an advert'
				],
				cta: 'Manage adverts'
			}
		}
	},
	{
		id: 'tartaros',
		kind: 'bot',
		image: '/img/tartaros.svg',
		href: 'https://t.me/tartaros_report_bot',
		text: {
			de: {
				name: 'Tartaros',
				audience: 'Für Gruppenadmins',
				tagline: 'Eine gemeinsame Sperrliste gegen Spammer und Betrüger',
				description:
					'Gruppen melden Spammer und Betrüger an eine gemeinsame Liste, und alle teilnehmenden Gruppen erkennen sie, bevor sie Schaden anrichten. Ab in die Tiefen des Tartaros.',
				features: [
					'Verdächtige Nutzer direkt in Telegram melden',
					'Jede Meldung wird geprüft, bevor sie zählt',
					'Ein Betrüger, der einmal auffliegt, ist überall bekannt',
					'Für Gruppen jeder Größe'
				],
				cta: 'Bot starten'
			},
			en: {
				name: 'Tartaros',
				audience: 'For group admins',
				tagline: 'A shared blacklist of spammers and scammers',
				description:
					'Groups report spammers and scammers to one shared list, and every participating group recognises them before they do harm. Straight into the depths of Tartaros.',
				features: [
					'Report suspicious users right in Telegram',
					'Every report is reviewed before it counts',
					'A scammer caught once is known everywhere',
					'For groups of any size'
				],
				cta: 'Start the bot'
			}
		}
	},
	{
		id: 'geo',
		kind: 'tool',
		image: '/img/geo.svg',
		href: '/geo',
		text: {
			de: {
				name: 'Geo',
				audience: 'Für die Redaktion',
				tagline: 'Lagekarten für Beiträge in wenigen Minuten',
				description:
					'Markiere Orte, Frontlinien und Gebiete auf einer Karte und lade sie als fertiges Bild herunter, im Stil der MilitärNews-Kanäle. Das Bild schickst du dann wie jedes andere Foto mit deinem Beitrag.',
				features: [
					'Orte, Linien und Flächen per Klick',
					'Einheitlicher Kartenstil für alle Kanäle',
					'Download als Bild, direkt im Browser',
					'Auch als Mini-App im Vorschlags-Bot'
				],
				cta: 'Karte erstellen'
			},
			en: {
				name: 'Geo',
				audience: 'For editors',
				tagline: 'Situation maps for posts in minutes',
				description:
					'Mark places, front lines and areas on a map and download it as a finished picture in the style of the MilitärNews channels. Then send it with your post like any other photo.',
				features: [
					'Places, lines and areas with a click',
					'One map style across all channels',
					'Download as a picture, right in the browser',
					'Also a mini app in the suggestion bot'
				],
				cta: 'Make a map'
			}
		}
	},
	{
		id: 'chart',
		kind: 'tool',
		image: '/img/chart.svg',
		href: '/chart',
		text: {
			de: {
				name: 'Diagramme',
				audience: 'Für die Redaktion',
				tagline: 'Zahlen auf einen Blick, als Bild für den Kanal',
				description:
					'Trage Zahlen ein, etwa Verluste, Lieferungen oder Abschüsse, und erhalte ein sauberes Diagramm im MilitärNews-Stil. Herunterladen und mit dem Beitrag senden.',
				features: [
					'Balken-, Linien- und weitere Diagramme',
					'Farben und Schrift passend zu den Kanälen',
					'Download als Bild, direkt im Browser',
					'Auch als Mini-App im Vorschlags-Bot'
				],
				cta: 'Diagramm erstellen'
			},
			en: {
				name: 'Chart',
				audience: 'For editors',
				tagline: 'Numbers at a glance, as a picture for the channel',
				description:
					'Enter figures such as losses, deliveries or shoot-downs and get a clean chart in the MilitärNews style. Download it and send it with your post.',
				features: [
					'Bar, line and other chart',
					'Colours and type matching the channels',
					'Download as a picture, right in the browser',
					'Also a mini app in the suggestion bot'
				],
				cta: 'Make a chart'
			}
		}
	},
	{
		id: 'socmed',
		kind: 'tool',
		image: '/img/socmed.svg',
		href: '/socmed',
		text: {
			de: {
				name: 'SocMed',
				audience: 'Für die Redaktion',
				tagline: 'Konten und Beiträge auf sozialen Medien finden',
				description:
					'Eine Sammlung öffentlicher OSINT-Werkzeuge für Twitter, Facebook, Instagram und mehr. Suche nach Konten, Beiträgen und Mustern – direkt im Browser.',
				features: [
					'Recherchewerkzeuge für mehrere Plattformen',
					'Gezielte Suche mit Operatoren',
					'Sammlung nützlicher OSINT-Links',
					'Alles an einem Ort'
				],
				cta: 'Werkzeuge öffnen'
			},
			en: {
				name: 'SocMed',
				audience: 'For editors',
				tagline: 'Find accounts and posts across social platforms',
				description:
					'A collection of public OSINT tools for Twitter, Facebook, Instagram and more. Search accounts, posts and patterns right in the browser.',
				features: [
					'Research tools for several platforms',
					'Targeted searches with operators',
					'A curated list of useful OSINT links',
					'Everything in one place'
				],
				cta: 'Open the tools'
			}
		}
	},
	{
		id: 'ww3',
		kind: 'game',
		font: 'baloo',
		image: '/img/ww3.svg',
		href: 'https://ww3-sv.vercel.app',
		text: {
			de: {
				name: 'World War 3',
				audience: 'Für Leser',
				tagline: 'Satirische Spiele rund um Öl, Schiffe und Weltpolitik',
				description:
					'Eine Sammlung kleiner Cartoon-Rätsel und Arcade-Spiele, die das Weltgeschehen auf die Schippe nimmt. Läuft im Browser und als Telegram-Spiel, mit Bestenlisten für Gruppen.',
				features: [
					'Rund 50 Spielmodi',
					'Im Browser oder direkt in Telegram',
					'Bestenliste für jeden Gruppenchat',
					'In sechs Sprachen'
				],
				cta: 'Jetzt spielen'
			},
			en: {
				name: 'World War 3',
				audience: 'For readers',
				tagline: 'Satirical games about oil, shipping and world politics',
				description:
					'A collection of small cartoon puzzles and arcade games that pokes fun at world events. Plays in the browser and as a Telegram game, with leaderboards for groups.',
				features: [
					'Around 50 game modes',
					'In the browser or right inside Telegram',
					'A leaderboard for every group chat',
					'In six languages'
				],
				cta: 'Play now'
			}
		}
	},
	{
		id: 'ptb-kit',
		kind: 'tool',
		image: '/img/ptb-kit.svg',
		href: 'https://github.com/militaernews/ptb-kit',
		text: {
			de: {
				name: 'ptb-kit',
				audience: 'Für Bot-Entwickler',
				tagline: 'Die gemeinsamen Bausteine hinter den Bots',
				description:
					'Übersetzungen, token-sichere Logs, Fehlermeldungen im Log-Topic, Einstellungen, Telegram-Stars-Zahlungen, Telemetrie und Radar-Logos – als kleine Python-Bibliothek für alle MilitärNews-Bots.',
				features: [
					'Einheitliche Übersetzungen und Befehlsmenüs',
					'Einstellungen und Stars-Zahlungen aus einer Hand',
					'Strukturierte Ereignisse und sichere Fehlerberichte',
					'Open Source auf GitHub'
				],
				cta: 'Auf GitHub ansehen'
			},
			en: {
				name: 'ptb-kit',
				audience: 'For bot developers',
				tagline: 'The shared pieces behind the bots',
				description:
					'Translations, token-safe logs, error reports to a log topic, settings, Telegram Stars payments, telemetry and radar logos — a small Python library shared by the MilitärNews bots.',
				features: [
					'Consistent translations and command menus',
					'Settings and Stars payments in one place',
					'Structured events and safe error reports',
					'Open source on GitHub'
				],
				cta: 'View on GitHub'
			}
		}
	},
	{
		id: 'fwd',
		kind: 'tool',
		image: '/img/fwd.svg',
		href: '/fwd',
		text: {
			de: {
				name: 'Fwd',
				audience: 'Für Pro, Max, Redakteure und Admins',
				tagline: 'Kurze Links mit Klickstatistik',
				description:
					'fwd verkürzt Links für das Team und zählt jeden Klick. Erstelle Links im Browser oder direkt im Militärbot, und sieh in der Statistik, welche Links am häufigsten geöffnet werden.',
				features: [
					'Links in Sekunden erstellen und kopieren',
					'Klicks pro Tag und beliebteste Links',
					'Verwaltung im Browser und im Telegram-Bot',
					'Nur für bezahlte Pläne und die Redaktion'
				],
				cta: 'fwd öffnen'
			},
			en: {
				name: 'Fwd',
				audience: 'For Pro, Max, editors and admins',
				tagline: 'Short links with click statistics',
				description:
					'fwd shortens links for the team and counts every click. Create links in the browser or straight from Militärbot, and see in the statistics which links get opened most.',
				features: [
					'Create and copy links in seconds',
					'Clicks per day and most-clicked links',
					'Manage links in the browser and in Telegram',
					'For paid plans and editors only'
				],
				cta: 'Open fwd'
			}
		}
	},
	{
		id: 'docs',
		kind: 'guide',
		icon: IconBookOpen,
		href: '/docs',
		text: {
			de: {
				name: 'Doku',
				audience: 'Für alle Nutzer',
				tagline: 'Anleitungen zu Werkzeugen, Bots und MCP-Server',
				description:
					'Schritt-für-Schritt-Anleitungen für alle Werkzeuge und Bots: Konto und Pläne, Newsmix, viz, Karten und Diagramme, Posten in elf Sprachen, Moderation und der MCP-Server für KI-Assistenten. Mit Antworten auf häufige Fragen.',
				features: [
					'Erste Schritte, Konto und Pläne',
					'Eine Seite pro Werkzeug und Bot',
					'MCP-Server für KI-Assistenten',
					'Antworten auf häufige Fragen'
				],
				cta: 'Doku lesen'
			},
			en: {
				name: 'Docs',
				audience: 'For everyone',
				tagline: 'Guides to the tools, bots and MCP server',
				description:
					'Step-by-step guides to every tool and bot: account and plans, Newsmix, viz, maps and charts, posting in eleven languages, moderation and the MCP server for AI assistants. With answers to common questions.',
				features: [
					'Getting started, account and plans',
					'One page per tool and bot',
					'MCP server for AI assistants',
					'Answers to common questions'
				],
				cta: 'Read the docs'
			}
		}
	},
	{
		id: 'converters',
		kind: 'tool',
		image: '/img/converters.svg',
		href: '/converters',
		text: {
			de: {
				name: 'Umrechner',
				audience: 'Für alle',
				tagline: 'Zeitstempel, Koordinaten und Links umrechnen',
				description:
					'Kleine Helfer direkt im Browser: Unix-Zeit in lesbare Daten umwandeln, Koordinaten zwischen Dezimalgrad und Grad/Minuten/Sekunden umrechnen und Tracking-Anhänge aus Links entfernen.',
				features: [
					'Zeitstempel in UTC, lokal und ISO',
					'Koordinaten als Dezimalgrad oder DMS',
					'Tracking-Parameter aus Links entfernen'
				],
				cta: 'Öffnen'
			},
			en: {
				name: 'Converters',
				audience: 'For everyone',
				tagline: 'Convert timestamps, coordinates and links',
				description:
					'Small helpers right in the browser: turn Unix time into readable dates, convert coordinates between decimal degrees and degrees/minutes/seconds, and strip tracking junk from links.',
				features: [
					'Timestamps in UTC, local time and ISO',
					'Coordinates as decimal degrees or DMS',
					'Remove tracking parameters from links'
				],
				cta: 'Open'
			}
		}
	},
	{
		id: 'feed',
		kind: 'tool',
		icon: IconRss,
		image: '/img/feed.svg',
		href: '/feed',
		text: {
			de: {
				name: 'Live-Feed',
				audience: 'Für alle',
				tagline: 'Was die Quellen gerade melden',
				description:
					'Das Kommandozentrum zu den gesammelten Quellen: Aktivitätsgrad über 30 Tage, ein Monitor je Land mit Stabilitätswert und die neuesten Meldungen, jede Minute aktualisiert.',
				features: [
					'Aktivitätsgrad aus Abdeckung und Tempo',
					'Länder-Monitor mit Stabilitätswert',
					'Neueste Meldungen mit Quelle und Zeit'
				],
				cta: 'Feed öffnen'
			},
			en: {
				name: 'Live feed',
				audience: 'For everyone',
				tagline: 'What the sources report right now',
				description:
					'A command center over the collected sources: a 30-day activity level, a country monitor with a stability score, and the latest reports, refreshed every minute.',
				features: [
					'Activity level from coverage and pace',
					'Country monitor with a stability score',
					'Latest reports with source and time'
				],
				cta: 'Open the feed'
			}
		}
	},
	{
		id: 'intel',
		kind: 'tool',
		image: '/img/intel.svg',
		href: '/intel',
		text: {
			de: {
				name: 'Intel',
				audience: 'Für alle',
				tagline: 'Was Newsmix sammelt, auf einer Weltkarte',
				description:
					'Die Quellen hinter Newsmix als Weltkarte: je Region, wie viele Kanäle gesammelt werden, dazu Beiträge und Sprachen aus derselben Statistik.',
				features: [
					'Quellen je Region auf der Karte',
					'Sammelzahlen auf einen Blick',
					'Ohne Konto lesbar'
				],
				cta: 'Karte öffnen'
			},
			en: {
				name: 'Intel',
				audience: 'For everyone',
				tagline: 'What Newsmix collects, on a world map',
				description:
					'The sources behind Newsmix as a world map: how many channels are collected per region, plus posts and languages from the same figures.',
				features: [
					'Sources per region on the map',
					'Collection figures at a glance',
					'Readable without an account'
				],
				cta: 'Open the map'
			}
		}
	}
];

export const UI: Record<
	Lang,
	{
		title: string;
		description: string;
		lead: string;
		toolsTitle: string;
		toolsText: string;
		gamesTitle: string;
		gamesText: string;
		botsTitle: string;
		botsText: string;
		channelsTitle: string;
		channelsText: string;
		statsTitle: string;
		statsText: string;
		guideTitle: string;
		guideText: string;
		contactTitle: string;
		contactText: string;
		contactCta: string;
		footer: string;
	}
> = {
	de: {
		title: 'MilitärNews Werkzeuge',
		description:
			'Die Werkzeuge hinter den MilitärNews-Kanälen: Nachrichten aus aller Welt, Bildersuche, Schutz vor Spammern und Werbung für Telegram.',
		lead: 'Die Werkzeuge hinter den MilitärNews-Kanälen: Nachrichten aus aller Welt, Bildersuche, Schutz vor Spammern und Werbung für Telegram-Kanäle und Bots.',
		toolsTitle: 'Tools',
		toolsText: 'Im Browser öffnen – für Nachrichten, Bilder, Karten und Zahlen.',
		gamesTitle: 'Games',
		gamesText:
			'Satirische Spiele rund um Öl, Schiffe und Weltpolitik – im Browser und in Telegram.',
		botsTitle: 'Telegram-Bots',
		botsText: 'Direkt im Chat – für Kanäle, Werbung und Gruppen.',
		channelsTitle: 'Die Kanäle',
		channelsText: 'Elf Sprachkanäle, die aus einem deutschen Post entstehen. Ein Klick genügt.',
		statsTitle: 'Kanäle in Zahlen',
		statsText:
			'Elf Sprachausgaben, vier Themen-Feeds und drei Specials – alle Kanäle auf einen Blick.',
		guideTitle: 'Doku',
		guideText: 'Anleitungen zu allen Werkzeugen und Bots – auf Deutsch und Englisch.',
		contactTitle: 'Fragen oder Interesse?',
		contactText:
			'Du möchtest Zugang zu Newsmix, Werbung über litfass schalten oder einen der Bots in deinem Kanal einsetzen? Schreib uns.',
		contactCta: 'Kontakt aufnehmen',
		footer: 'MilitärNews'
	},
	en: {
		title: 'MilitärNews tools',
		description:
			'The tools behind the MilitärNews channels: news from all over the world, picture search, protection from spammers and adverts for Telegram.',
		lead: 'The tools behind the MilitärNews channels: news from all over the world, picture search, protection from spammers and adverts for Telegram channels and bots.',

		toolsTitle: 'Tools',
		toolsText: 'Open in your browser — for news, pictures, maps and numbers.',
		gamesTitle: 'Games',
		gamesText:
			'Satirical games about oil, shipping and world politics — in the browser and in Telegram.',
		botsTitle: 'Telegram bots',
		botsText: 'Right in the chat — for channels, adverts and groups.',
		channelsTitle: 'The channels',
		channelsText:
			'Eleven language channels born from a single German post. One click is all it takes.',
		statsTitle: 'Channels in numbers',
		statsText:
			'Eleven language editions, four topic feeds and three specials — every channel at a glance.',
		guideTitle: 'Docs',
		guideText: 'Guides to every tool and bot — in German and English.',
		contactTitle: 'Questions or interested?',
		contactText:
			'Want access to Newsmix, adverts through litfass or one of the bots in your channel? Write to us.',
		contactCta: 'Get in touch',
		footer: 'MilitärNews'
	}
};
