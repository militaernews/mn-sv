/** Which searches still work. Much of the original list is older than the services it uses:
 *  this says which ones are gone, since when and why, so nobody hunts for a mistake of their
 *  own. Checked in December 2026. Pure and testable. */
import type { ToolkitTool } from './types.js';

export type GoneReason =
	/** The whole service closed. */
	| 'closed'
	/** The service exists, but took this search away. */
	| 'removed'
	/** The page exists, but no longer takes what was typed. */
	| 'start'
	/** The name now belongs to something else. */
	| 'taken'
	/** The site was rebuilt, and a script no longer finds what it reads there. */
	| 'rebuilt'
	/** No answer when it was last checked. */
	| 'silent';

export interface ToolState {
	/** `account`: works, but only for people who are signed in or approved there. */
	state: 'open' | 'account' | 'gone';
	reason?: GoneReason;
	service?: string;
	/** Month it ended, as YYYY-MM or YYYY. */
	since?: string;
}

/** The month in which all addresses were tried. */
export const CHECKED = '2026-12';

const gone = (reason: GoneReason, service: string, since?: string): ToolState => ({
	state: 'gone',
	reason,
	service,
	since
});
const account = (service: string): ToolState => ({ state: 'account', service });

const RULES: [RegExp, ToolState][] = [
	// Names from the classic design, which Facebook switched off for everybody.
	[/UFIPagerLink|uiMediaThumbImg|\/ajax\/typeahead\//, gone('rebuilt', 'Facebook', '2020-09')],
	[/storyboard_spec/, gone('rebuilt', 'YouTube')],
	// Facebook's graph search: everything that combined people, places and likes.
	[/facebook\.com\/search\/(str\/|\{)/, gone('removed', 'Facebook', '2019-06')],
	[/facebook\.com\/search\.php/, gone('removed', 'Facebook', '2018-04')],
	[/facebook\.com\//, account('Facebook')],
	[/\/\/x\.com\/search/, account('X')],
	[/plus\.google\.com/, gone('closed', 'Google+', '2019-04')],
	[/periscope\.tv/, gone('closed', 'Periscope', '2021-03')],
	[/socialbearing\.com/, gone('closed', 'Social Bearing', '2023-04')],
	[/carrot2\.org/, gone('closed', 'Carrot2')],
	[/api\.pushshift\.io/, account('Pushshift')],
	[/pipl\.com/, account('Pipl')],
	[/pastebin\.com\/search/, account('Pastebin')],
	[/google\.com\/search\?q=link:/, gone('removed', 'Google', '2017')],
	[/google\.com\/search\?q=related:/, gone('removed', 'Google', '2023-07')],
	[/webcache\.googleusercontent\.com/, gone('removed', 'Google', '2024-09')],
	[/twitch\.tv\/communities\//, gone('removed', 'Twitch')],
	[/player\.twitch\.tv/, gone('removed', 'Twitch')],
	[/socialblade\.com\/dailymotion/, gone('removed', 'Social Blade')],
	[/websta\.me/, gone('removed', 'WebSta.me')],
	[/followerwonk\.com\/compare/, gone('start', 'Followerwonk')],
	[/usersearch\.org\/results_advanced/, gone('start', 'UserSearch')],
	[/map\.snapchat\.com/, gone('start', 'Snapchat')],
	[/twicsy\.com/, gone('taken', 'Twicsy')],
	[/gettwitterid\.com/, gone('taken', 'GetTwitterId')],
	[/usersherlock\.com/, gone('taken', 'UserSherlock')],
	[/domainbigdata\.com/, gone('silent', 'DomainBigData')],
	[/mixagram\.com/, gone('silent', 'Mixagram')],
	[/bioischanged\.com/, gone('silent', 'Bio Is Changed')],
	[/snoopsnoo\.com/, gone('silent', 'SnoopSnoo')],
	[/snapdex\.com/, gone('silent', 'Snapdex')],
	[/kikusernames\.com/, gone('silent', 'Kik Usernames')],
	[/searchelectoralroll\.co\.uk/, gone('silent', 'Search Electoral Roll')]
];

/** The rules, for the test that none of them has become pointless. */
export const STATE_RULES = RULES.map(([pattern]) => pattern);

export function toolState(tool: ToolkitTool): ToolState {
	const target = tool.url ?? tool.bookmarklet ?? '';
	return RULES.find(([pattern]) => pattern.test(target))?.[1] ?? { state: 'open' };
}

export const isGone = (tool: ToolkitTool) => toolState(tool).state === 'gone';
