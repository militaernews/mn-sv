/** Every page of the site that people can go to, in one list.
 *
 * The rail, the phone menu, the quick search, the "G then letter" keys and the
 * suggestions on the error page all read it, so a new page shows up everywhere. */
import type { Component } from 'svelte';
import IconHouse from '~icons/lucide/house';
import IconGrid from '~icons/lucide/layout-grid';
import IconNewspaper from '~icons/lucide/newspaper';
import IconNetwork from '~icons/lucide/network';
import IconChart from '~icons/lucide/chart-column';
import IconScale from '~icons/lucide/scale';
import IconHeart from '~icons/lucide/heart';
import IconInbox from '~icons/lucide/inbox';
import IconRadar from '~icons/lucide/radar';
import IconFlask from '~icons/lucide/flask-conical';
import IconBook from '~icons/lucide/book-open';
import IconScroll from '~icons/lucide/scroll-text';
import IconInfo from '~icons/lucide/info';
import IconGem from '~icons/lucide/gem';
import IconSettings from '~icons/lucide/settings';
import IconUser from '~icons/lucide/user-round';
import IconPalette from '~icons/lucide/palette';
import IconRepeat from '~icons/lucide/repeat';
import IconFile from '~icons/lucide/file-text';
import IconShield from '~icons/lucide/shield';
import { m } from './paraglide/messages.js';

export type NavIcon = Component<{ class?: string; 'aria-hidden'?: 'true' }>;

export interface SitePage {
	href: string;
	label: () => string;
	/** Another name for the phone menu, where the label alone would be ambiguous. */
	menuLabel?: () => string;
	/** One line about the page, for the quick search. */
	hint?: () => string;
	icon: NavIcon;
	/** Words people may type instead of the label, in any language. */
	keywords?: string;
	/** The letter that opens the page after G. */
	key?: string;
	/** Where the desktop rail shows it. */
	rail?: 'main' | 'bottom';
	/** Listed under "more" in the phone menu (the tools have their own list there). */
	menu?: boolean;
	/** Hidden from people without this right. */
	need?: 'session' | 'admin';
}

export const SITE_PAGES: readonly SitePage[] = [
	{
		href: '/',
		label: m.navHome,
		icon: IconHouse,
		keywords: 'start home startseite головна radar',
		key: 'h',
		rail: 'main'
	},
	{
		href: '/tools',
		label: m.navTools,
		menuLabel: m.toolsTitle,
		hint: m.toolsLead,
		icon: IconGrid,
		keywords: 'tools werkzeuge інструменти bots games spiele apps',
		key: 't',
		rail: 'main',
		menu: true
	},
	{
		href: '/newsmix',
		label: m.navNewsmix,
		hint: m.nmIndexDescription,
		icon: IconNewspaper,
		keywords: 'channels kanäle канали sources quellen telegram news',
		key: 'n',
		rail: 'main'
	},
	{
		href: '/newsmix/network',
		label: m.nmNetworkTitle,
		hint: m.nmNetworkText,
		icon: IconNetwork,
		keywords: 'newsmix network graph netzwerk мережа citations zitate'
	},
	{
		href: '/newsmix/stats',
		label: m.statsTitle,
		hint: m.statsText,
		icon: IconChart,
		keywords: 'newsmix stats statistics statistik статистика numbers zahlen'
	},
	{
		href: '/newsmix/compare',
		label: m.nmCompareTitle,
		hint: m.nmCompareText,
		icon: IconScale,
		keywords: 'newsmix compare versus vergleich порівняння'
	},
	{
		href: '/newsmix/favorites',
		label: m.nmFavoritesTitle,
		hint: m.nmFavoritesText,
		icon: IconHeart,
		keywords: 'newsmix favorites favourites favoriten обране saved',
		need: 'session'
	},
	{
		href: '/newsmix/pending',
		label: m.nmSubmissionsTitle,
		hint: m.nmSubmissionsText,
		icon: IconInbox,
		keywords: 'newsmix pending submissions eingereicht vorschläge заявки',
		need: 'session'
	},
	{
		href: '/intel',
		label: m.intelTitle,
		hint: m.intelLead,
		icon: IconRadar,
		keywords: 'intel world map weltkarte regions countries länder країни розвідка',
		key: 'i',
		rail: 'main'
	},
	{
		href: '/research',
		label: m.navResearch,
		hint: m.researchText,
		icon: IconFlask,
		keywords: 'research papers studien forschung дослідження pdf analysis',
		key: 'r',
		rail: 'main',
		menu: true
	},
	{
		href: '/docs',
		label: m.navDocs,
		hint: m.docsDescription,
		icon: IconBook,
		keywords: 'docs documentation help hilfe anleitung довідка handbook mcp',
		key: 'd',
		rail: 'main',
		menu: true
	},
	{
		href: '/changelog',
		label: m.navChangelog,
		icon: IconScroll,
		keywords: 'changelog updates news neu änderungen зміни release version',
		key: 'c',
		rail: 'main',
		menu: true
	},
	{
		href: '/about',
		label: m.navAbout,
		hint: m.uiAboutText,
		icon: IconInfo,
		keywords: 'about team story über uns geschichte про нас channels',
		key: 'a',
		rail: 'main',
		menu: true
	},
	{
		href: '/pricing',
		label: m.navPricing,
		hint: m.plansText,
		icon: IconGem,
		keywords: 'pricing plans pro max preise pass stars ціни тарифи',
		rail: 'bottom',
		menu: true
	},
	{
		href: '/settings',
		label: m.navSettings,
		hint: m.settingsAppearanceText,
		icon: IconSettings,
		keywords: 'settings language theme dark einstellungen sprache design налаштування мова',
		key: 's',
		rail: 'bottom',
		menu: true
	},
	{
		href: '/profile',
		label: m.navProfile,
		hint: m.profileText,
		icon: IconUser,
		keywords: 'profile account konto usage limits профіль',
		key: 'p',
		need: 'session'
	},
	{
		href: '/brand',
		label: m.brandTitle,
		hint: m.brandText,
		icon: IconPalette,
		keywords: 'brand logo wordmark svg png marke бренд assets',
		menu: true
	},
	{
		href: '/socmed/converters',
		label: m.convTitle,
		hint: m.convLead,
		icon: IconRepeat,
		keywords:
			'converters timestamp unix utc coordinates dms distance koordinaten zeitstempel umrechnen конвертери'
	},
	{
		href: '/about/licenses',
		label: m.aboutLicenses,
		hint: m.aboutLicensesText,
		icon: IconFile,
		keywords: 'licenses licences open source lizenzen quellen ліцензії'
	},
	{
		href: '/legal/imprint',
		label: m.legalImprint,
		hint: m.legalImprintSummary,
		icon: IconFile,
		keywords: 'imprint impressum legal rechtliches'
	},
	{
		href: '/legal/privacy',
		label: m.legalPrivacy,
		hint: m.legalPrivacySummary,
		icon: IconFile,
		keywords: 'privacy datenschutz gdpr dsgvo конфіденційність legal'
	},
	{
		href: '/legal/terms',
		label: m.legalTerms,
		hint: m.legalTermsSummary,
		icon: IconFile,
		keywords: 'terms agb nutzungsbedingungen умови legal'
	},
	{
		href: '/legal/withdrawal',
		label: m.legalWithdrawal,
		hint: m.legalWithdrawalSummary,
		icon: IconFile,
		keywords: 'withdrawal widerruf refund відмова legal'
	},
	{
		href: '/admin',
		label: m.navAdmin,
		hint: m.adminText,
		icon: IconShield,
		keywords: 'admin console overview verwaltung',
		need: 'admin'
	},
	{
		href: '/admin/usage',
		label: m.adminNavUsage,
		hint: m.adminUsageText,
		icon: IconShield,
		keywords: 'admin usage telemetry nutzung',
		need: 'admin'
	},
	{
		href: '/admin/users',
		label: m.adminNavUsers,
		hint: m.adminUsersText,
		icon: IconShield,
		keywords: 'admin users nutzer',
		need: 'admin'
	},
	{
		href: '/admin/access',
		label: m.adminNavAccess,
		hint: m.adminAccessText,
		icon: IconShield,
		keywords: 'admin access roles invites rollen einladungen',
		need: 'admin'
	},
	{
		href: '/admin/gifts',
		label: m.adminNavGifts,
		hint: m.adminGiftsText,
		icon: IconShield,
		keywords: 'admin gift codes gutscheine',
		need: 'admin'
	},
	{
		href: '/admin/collectors',
		label: m.adminNavCollectors,
		hint: m.adminCollectorsText,
		icon: IconShield,
		keywords: 'admin collectors sources crawl',
		need: 'admin'
	},
	{
		href: '/admin/viz',
		label: m.adminNavViz,
		hint: m.adminVizText,
		icon: IconShield,
		keywords: 'admin viz collections',
		need: 'admin'
	},
	{
		href: '/admin/health',
		label: m.adminHealthTitle,
		hint: m.adminHealthText,
		icon: IconShield,
		keywords: 'admin status health services',
		need: 'admin'
	}
];

/** True when the address belongs to the page or one below it. */
export function isUnder(path: string, href: string): boolean {
	return href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`);
}
