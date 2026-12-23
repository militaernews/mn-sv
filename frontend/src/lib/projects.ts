import type { Component } from 'svelte';
import IconBookOpen from '~icons/lucide/book-open';
import IconScanEye from '~icons/lucide/scan-eye';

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
				name: 'Viz',
				audience: 'Für die Redaktion',
				tagline: 'Findet den Beitrag, in dem ein Bild zuerst auftauchte',
				description:
					'Lade ein Foto hoch oder beschreibe es in Worten: Viz durchsucht die Kanäle und zeigt den frühesten Beitrag mit diesem Bild – und verfolgt die Quelle, wie Bild und Video von Kanal zu Kanal weiterwandern. So lässt sich die Herkunft eines Bildes in Sekunden prüfen.',
				features: [
					'Erkennt verkleinerte und neu komprimierte Kopien',
					'Suche mit Foto, einem Moment aus einem Video oder Worten',
					'Sucht auch nur einen markierten Ausschnitt',
					'Quellenverfolgung: wie Bilder und Videos sich verbreiten'
				],
				cta: 'Viz öffnen'
			},
			en: {
				name: 'Viz',
				audience: 'For editors',
				tagline: 'Finds the post a picture first appeared in',
				description:
					'Upload a photo or describe it in words: Viz searches the channels and shows the earliest post with that picture – and traces the source of how an image or video spread from channel to channel. Checking where a picture comes from takes seconds.',
				features: [
					'Recognises copies that were resized or compressed again',
					'Search with a photo, a moment of a video, or words',
					'Searches just a marked part, for example without a caption',
					'Source trace: how images and videos spread'
				],
				cta: 'Open Viz'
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
				tagline: 'Eigenwerbung und kurze Links',
				description:
					'Werbung für eigene Kanäle und Partner, verwaltet hier auf der Seite oder im Telegram-Bot und ausgespielt in Spielen, Mini Apps, Bots und Kanälen, die zum Inhalt passen. Dazu der Linkverkürzer fürs Team, mit Klickstatistik. Ohne Tracking, ohne Cookies, ohne Profile.',
				features: [
					'Anzeigen nur dort, wo sie thematisch passen',
					'Als Karte, Banner oder Poster in deinen Farben',
					'Aufrufe, Klicks und Klickraten je Anzeige und Werbeplatz',
					'Kurze Links mit Klicks pro Tag und beliebtesten Links'
				],
				cta: 'litfass öffnen'
			},
			en: {
				name: 'litfass',
				audience: 'For advertisers and channels',
				tagline: 'House adverts and short links',
				description:
					'Adverts for your own channels and partners, managed here on the site or in a Telegram bot and shown in games, Mini Apps, bots and channels whose content fits. Plus the team link shortener, with click statistics. No tracking, no cookies, no profiles.',
				features: [
					'Adverts only where the topic fits',
					'As a card, banner or poster in your colours',
					'Views, clicks and click rates per advert and placement',
					'Short links with clicks per day and most-clicked links'
				],
				cta: 'Open litfass'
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
					'Eine Sammlung öffentlicher OSINT-Werkzeuge für Twitter, Facebook, Instagram und mehr, dazu kleine Umrechner für Zeitstempel, Koordinaten und Links. Suche nach Konten, Beiträgen und Mustern – direkt im Browser.',
				features: [
					'Recherchewerkzeuge für mehrere Plattformen',
					'Gezielte Suche mit Operatoren',
					'Zeitstempel, Koordinaten und Links umrechnen',
					'Alles an einem Ort'
				],
				cta: 'Werkzeuge öffnen'
			},
			en: {
				name: 'SocMed',
				audience: 'For editors',
				tagline: 'Find accounts and posts across social platforms',
				description:
					'A collection of public OSINT tools for Twitter, Facebook, Instagram and more, plus small converters for timestamps, coordinates and links. Search accounts, posts and patterns right in the browser.',
				features: [
					'Research tools for several platforms',
					'Targeted searches with operators',
					'Convert timestamps, coordinates and links',
					'Everything in one place'
				],
				cta: 'Open the tools'
			}
		}
	},
	{
		id: 'osint2',
		kind: 'tool',
		image: '/img/osint2.svg',
		href: '/osint2',
		text: {
			de: {
				name: 'OSINT2',
				audience: 'Für die Recherche',
				tagline: 'Spuren sammeln, bewerten und belegen',
				description:
					'Ein Arbeitsbereich für OSINT-Recherchen: Entitäten aus Texten oder einer Seite herausziehen, ihre Herkunft festhalten und mit der Admiralty-Skala bewerten. Die Beweiskette findet den kürzesten Weg zwischen zwei Punkten und versiegelt jeden Schritt mit SHA-512 – alles lokal im Browser.',
				features: [
					'Entitäten, Beziehungen und Herkunft in einem Graphen',
					'Admiralty-Bewertung A–F × 1–6',
					'Beweiskette als kürzester Weg zwischen zwei Punkten',
					'Belege mit SHA-512 versiegelt, lokal gespeichert'
				],
				cta: 'OSINT2 öffnen'
			},
			en: {
				name: 'OSINT2',
				audience: 'For research',
				tagline: 'Collect leads, grade them and prove the path',
				description:
					'A workspace for OSINT research: pull entities out of text or a page, keep where each one came from and grade it on the Admiralty scale. The proof chain finds the shortest path between two points and seals every step with SHA-512 – all locally in the browser.',
				features: [
					'Entities, relations and provenance in one graph',
					'Admiralty grading A–F × 1–6',
					'Proof chain as the shortest path between two points',
					'Evidence sealed with SHA-512, stored locally'
				],
				cta: 'Open OSINT2'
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
		id: 'intel',
		kind: 'tool',
		image: '/img/intel.svg',
		href: '/intel',
		text: {
			de: {
				name: 'Intel',
				audience: 'Für alle',
				tagline: 'Die Welt nach Ländern: Meldungen und Kennzahlen',
				description:
					'Eine Weltkarte zum Umschalten: Quellen und Beiträge aus Newsmix, Verteidigungsausgaben, Streitkräfte und mehr. Dazu Länder zum Verfolgen und Vergleichen und Ereignisse, die mehrere Kanäle gemeldet haben.',
				features: [
					'Neun Kennzahlen auf der Karte und als Rangliste',
					'Länderseiten mit Vergleich',
					'Deine Länder mit ihrer neuesten Meldung'
				],
				cta: 'Intel öffnen'
			},
			en: {
				name: 'Intel',
				audience: 'For everyone',
				tagline: 'The world by country: reports and figures',
				description:
					'A world map you can switch between sources and posts from Newsmix, defence spending, armed forces and more. With countries to follow and compare, and events that several channels reported.',
				features: [
					'Nine figures on the map and as a ranking',
					'Country pages with comparisons',
					'Your countries with their newest report'
				],
				cta: 'Open Intel'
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

/** The project a path belongs to: the longest matching internal href. */
export function projectForPath(path: string): Project | undefined {
	const clean = (path.split(/[?#]/)[0] || '/').replace(/\/+$/, '') || '/';
	return PROJECTS.filter((project) => project.href.startsWith('/'))
		.sort((a, b) => b.href.length - a.href.length)
		.find((project) => clean === project.href || clean.startsWith(`${project.href}/`));
}
