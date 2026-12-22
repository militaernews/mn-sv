/** How a post gets to each channel of the network, the way the guides describe it
 *  (start, posting bot, suggestion bot and Newsmix). */

import { CHANNELS, type Channel } from '#lib/projects.js';

export type Kind = Channel['kind'];

/** The German channel, where every post of the language editions appears first. */
export const FLAGSHIP = 'MilitaerNews';

/** What happens to a post before it reaches a channel. */
export type Stop = 'collect' | 'check' | 'german' | 'translate' | 'follow' | 'into' | 'sort';

/** The stops on the way to a channel, without the channel itself. The special channels have
 *  a subject of their own and take no part in the distribution. */
export function stopsTo(channel: Channel): Stop[] {
	if (channel.kind === 'feed') return ['follow', 'into', 'sort'];
	if (channel.kind === 'special') return [];
	if (channel.username === FLAGSHIP) return ['collect', 'check'];
	return ['collect', 'check', 'german', 'translate'];
}

interface Edition {
	/** ISO 639-1. */
	code: string;
	/** What the language calls itself. */
	own: string;
	/** "Breaking news", to show what the translation does. */
	sample: string;
}

export const EDITIONS: Record<string, Edition> = {
	MilitaerNews: { code: 'de', own: 'Deutsch', sample: 'Eilmeldung' },
	MilitaryNewsEN: { code: 'en', own: 'English', sample: 'Breaking news' },
	MilitaryNewsTR: { code: 'tr', own: 'Türkçe', sample: 'Son dakika' },
	MilitaryNewsFA: { code: 'fa', own: 'فارسی', sample: 'خبر فوری' },
	MilitaryNewsRU: { code: 'ru', own: 'Русский', sample: 'Срочная новость' },
	MilitaryNewsBR: { code: 'pt', own: 'Português', sample: 'Urgente' },
	MilitaryNewsES: { code: 'es', own: 'Español', sample: 'Última hora' },
	MilitaryNewsFR: { code: 'fr', own: 'Français', sample: 'Dernière minute' },
	MilitaryNewsITA: { code: 'it', own: 'Italiano', sample: 'Ultim’ora' },
	MilitaryNewsAR: { code: 'ar', own: 'العربية', sample: 'عاجل' },
	MilitaryNewsIDN: { code: 'id', own: 'Bahasa Indonesia', sample: 'Berita terkini' }
};

/** The channel list has German and English names. */
export const NAMES_UK: Record<string, string> = {
	MilitaerNews: 'Німецька',
	MilitaryNewsEN: 'Англійська',
	MilitaryNewsTR: 'Турецька',
	MilitaryNewsFA: 'Перська',
	MilitaryNewsRU: 'Російська',
	MilitaryNewsBR: 'Португальська',
	MilitaryNewsES: 'Іспанська',
	MilitaryNewsFR: 'Французька',
	MilitaryNewsITA: 'Італійська',
	MilitaryNewsAR: 'Арабська',
	MilitaryNewsIDN: 'Індонезійська',
	MilitaerMemes: 'Меми',
	newsmix_ukraine: 'Україна',
	newsmix_kaukasus: 'Кавказ',
	newsmix_afrika: 'Африка',
	newsmix_israel: 'Ізраїль',
	newsmix_suedamerika: 'Південна Америка',
	newsmix_asien: 'Азія',
	'lage.bericht': 'lage.bericht',
	blog_itisinteresting: 'ІТ і техніка',
	FinanzPionier: 'Фінанси'
};

export function nameOf(channel: Channel, lang: string): string {
	if (lang === 'uk') return NAMES_UK[channel.username] ?? channel.language.en;
	return channel.language[lang === 'de' ? 'de' : 'en'];
}

/** The channel with this username, however it was written; undefined for anything else. */
export function channelOf(username: string | null | undefined): Channel | undefined {
	const wanted = username?.replace(/^@/, '').toLowerCase();
	return CHANNELS.find((channel) => channel.username.toLowerCase() === wanted);
}

/** Where a channel can be read, and the name it has there. */
export function placeOf(channel: Channel): { href: string; handle: string; instagram: boolean } {
	const instagram = channel.url?.match(/instagram\.com\/([^/?#]+)/)?.[1];
	return {
		href: channel.url ?? `https://t.me/${channel.username}`,
		handle: `@${instagram ?? channel.username}`,
		instagram: Boolean(instagram)
	};
}

const editionIn = (code: string) =>
	Object.keys(EDITIONS).find((username) => EDITIONS[username].code === code);

/** The edition to begin with. Readers of the English page may only be there because the site
 *  does not speak their language, so the main language of their browser counts there. */
export function editionFor(site: string, browser: string | undefined): string {
	const code = site === 'en' ? (browser ?? '').toLowerCase().split('-')[0] : site;
	return editionIn(code) ?? editionIn('en')!;
}
