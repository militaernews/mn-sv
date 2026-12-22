/** The page somebody wanted to open when the site asked them to sign in. */
import IconGift from '~icons/lucide/gift';
import IconKey from '~icons/lucide/key-round';
import { m } from '../paraglide/messages.js';
import { projectForPath, type Lang } from '../projects.js';
import { isUnder, SITE_PAGES, type NavIcon } from '../sitePages.js';

export interface Target {
	name: string;
	/** Tools have a picture, other pages an icon. */
	image?: string;
	icon?: NavIcon;
	/** Signing in alone does not open it. */
	needsPass: boolean;
}

/** Tools behind a pass and what is open to everybody below them. A test compares both with the
 *  server's route rules. */
const LOCKED = ['/newsmix', '/viz', '/geo', '/chart', '/socmed', '/litfass'];
const OPEN = ['/newsmix/compare', '/newsmix/stats', '/socmed/converters'];

const under = (path: string, places: readonly string[]) =>
	places.some((place) => isUnder(path, place));

export const needsPass = (path: string) => under(path, LOCKED) && !under(path, OPEN);

/** What to call the page behind `next`; nothing for the start page and unknown addresses. */
export function targetOf(next: string, lang: Lang): Target | null {
	const path = next.split(/[?#]/)[0].replace(/(.)\/+$/, '$1');
	if (path === '/') return null;
	if (isUnder(path, '/gift')) return { name: m.giftTitle(), icon: IconGift, needsPass: false };
	if (isUnder(path, '/invite')) return { name: m.inviteTitle(), icon: IconKey, needsPass: false };

	const locked = needsPass(path);
	const [page] = SITE_PAGES.filter((item) => item.href !== '/' && isUnder(path, item.href)).sort(
		(a, b) => b.href.length - a.href.length
	);
	const tool = projectForPath(path);
	if (tool && tool.href.length >= (page?.href.length ?? 0)) {
		const { image, icon } = tool;
		return { name: tool.text[lang].name, image, icon, needsPass: locked };
	}
	return page ? { name: page.label(), icon: page.icon, needsPass: locked } : null;
}
