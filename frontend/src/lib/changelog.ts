/**
 * Features and fixes shipped. Each release (date) is shown grouped by scope
 * (general, an app or the bots), then by kind (new/fixed). Entries describe
 * what users notice; internal changes (services, refactors, tooling) stay out.
 *
 * Generated from the commits on main: one release per day a change landed,
 * duplicates merged into their first day.
 */

export type ChangeKind = 'added' | 'fixed';

/** Display order of the scopes on the changelog page. */
export const SCOPES = [
	'general',
	'newsmix',
	'viz',
	'chart',
	'geo',
	'fwd',
	'litfass',
	'bots'
] as const;

export type ChangeScope = (typeof SCOPES)[number];

const KINDS: ChangeKind[] = ['added', 'fixed'];

export interface Change {
	scope: ChangeScope;
	kind: ChangeKind;
	text: string;
}

export interface Release {
	date: string;
	/** One line that sums up the day, shown when the entry is folded. */
	title?: string;
	changes: Change[];
}

export interface KindGroup {
	kind: ChangeKind;
	changes: Change[];
}

export interface ScopeGroup {
	scope: ChangeScope;
	kinds: KindGroup[];
}

export const CHANGELOG: Release[] = [
	{
		date: '2027-01-02',
		title: 'A calmer footer and changelog',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'The footer no longer has a language picker; choose the language in the settings'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'The changelog page no longer shows the timeline graph at the top'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The guides explain the keyboard shortcuts, which still open with ?'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The profile button in the top bar shows your Telegram or Google avatar, or your initials when there is none'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Pages load with less JavaScript, a smaller fallback font and lighter guide pictures'
			}
		]
	},
	{
		date: '2027-01-01',
		title: 'Clearer controls and smoother reading',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'The footer has a language switcher for Deutsch, English and Українська'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Docs, research, tools and legal pages share the same headings, search highlights and touch targets, and help links stay reachable below the header while scrolling'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'OSINT, charts, Newsmix and account pages scroll more naturally without trapped panels, and the Litfass tabs, pricing cards and admin navigation fit small screens without sideways scrolling'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Settings choices, gift and invite forms, admin tables and dialogs now explain errors and sorting more clearly to screen readers'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Litfass has a bottom navigation bar on phones like Newsmix, and the app pages, Intel and Socmed end without the site footer'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Pinch zoom is turned off across the site except on maps and the citation graph'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'The floating scroll-to-top button is gone'
			},
			{
				scope: 'litfass',
				kind: 'added',
				text: 'Admins can compose, preview and pin channel posts with photos, videos, GIFs, formatted text and a button through /add_advertisement in the bot'
			}
		]
	},
	{
		date: '2026-12-31',
		title: 'One layout across the whole site',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Every page now shares the same width, page header and empty-state style, with a grouped navigation sidebar on desktop, a full-screen menu on phones and a footer below the content everywhere'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Tools, research, docs, Newsmix and the account pages no longer drift apart in width or spacing, and the Socmed panel opens in a sheet on small screens instead of pushing the searches down'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'The Litfass advert form shows the preview below the form on phones so the first field stays in view'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Legal pages keep their table of contents beside the text on wide screens, changelog dates stay pinned while scrolling, and the chart stage fills the width on phones'
			}
		]
	},
	{
		date: '2026-12-30',
		title: 'Deep research in OSINT2',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'OSINT2 plans a deep research pass from an entity: search variants, a query matrix, manual targets and a research log that keeps negative results and seals them with the evidence'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Opening a Pro app counts against the daily limit, and the profile explains when all uses are taken; Max, editors and admins stay unlimited'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Gift and reward passes are kept for every account, including Google sign-ins, and a Pro gift extends Max without downgrading it'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Gift pages ask for sign-in first, push notifications promise only the daily Pro limit reminder, and the stored push plan follows the account plan'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'An accepted editor invite works on every device and ends when the invite is revoked or expires'
			},
			{
				scope: 'litfass',
				kind: 'fixed',
				text: 'A/B texts alternate per UTC day, and statistics compare views, clicks and click rate for each variant'
			}
		]
	},
	{
		date: '2026-12-23',
		title: 'Every page reworked',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'A quick search opens from every page, and the home page leads from a task to the tool that does it'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Search inside the guides, pick up where you stopped reading, and go through the tools page as tiles or as a list'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Guides and other public pages you have opened can be read without a connection, and one page lists what is saved'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Slide through the changelog day by day and see what is new since your last visit'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Say what you want to do on the pricing page, find the pass that fits, and compare what each one unlocks'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The settings list what this browser remembers, each entry with a clear button and undo'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Your profile shows how long your pass lasts, when your next use frees up and what is worth doing next'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The sign-in page says where you will be taken and what to do when the sign-in does not arrive'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Editor invites lead through three steps, and expired, used or mistyped links say what to do next'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Search the legal texts down to the paragraph and copy a link to a section or the withdrawal form'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Pick the map and layers you used and copy the credit line; every source and library in use is listed'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Follow a post through our channels on the About page until it arrives at the one you picked'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Intel has a switchable world map, followed countries, story timelines that show who reported first, and country comparisons'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Search all research findings, read off and compare figures, cite a paper as text, BibTeX or RIS, and open the PDF at the right page'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Try our logo on a colour or your own photo with measured contrast, copy colours in five formats and get all files as one ZIP'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'SocMed fills in every fitting search from a name you type once, and the converters recognise a pasted link, ID, timestamp or coordinates'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'OSINT2 starts with a made-up example case or a pasted text, shows what a case still needs, connects entities in the graph and imports a dropped file'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'OSINT2 lost the evidence of graded entities after a reload and then counted the chain as broken'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'An OSINT2 case could not be imported on a device without cases'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Merely opening a gift link redeemed the gift'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Dead SocMed searches are gone, and the addresses for X and Facebook work again'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: "Several countries' sources stood in the wrong place on the Intel map"
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'A page that was not saved showed the home page when there was no connection'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: "Guides open in the reader's language on the first visit"
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Narrow the channel list by country, kind and language, draw a channel at random and find similar names after a typo'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'The channel page shows where a channel stands, what is typical for it and who cites it'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Put two channels face to face: who leads, who cites whom and their posts by month'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Favorites show their figures, can be ordered and copied, and name channels your favorites also cite'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'The citation network answers questions, finds the chain between two channels and shows communities'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'The statistics answer questions in a sentence and let you compare channels and lead on to them'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Paste a link when you suggest a channel: Newsmix says whether it knows it and fills in the rest; an edit shows each change next to the old value'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'You can see the status of your suggestions and change or withdraw them while they are open'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Saving a channel removed the feed its posts go to'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Countries in the statistics led to an empty list'
			},
			{
				scope: 'viz',
				kind: 'added',
				text: 'Search for a picture with a photo, a moment from a video or words, and see in one sentence who posted it first'
			},
			{
				scope: 'viz',
				kind: 'added',
				text: 'Choose the part of a picture that counts, compare matches side by side, follow them on a timeline and return to past searches'
			},
			{
				scope: 'chart',
				kind: 'added',
				text: 'Charts come with a live preview, undo, saved charts and video export'
			},
			{
				scope: 'geo',
				kind: 'added',
				text: 'The map has drawing, photo comparison, live layers, a sun and landmark search and picture export'
			},
			{
				scope: 'geo',
				kind: 'fixed',
				text: 'Locating a photo with your own AI key failed because the preset models had been switched off'
			},
			{
				scope: 'litfass',
				kind: 'added',
				text: 'Write an advert in five steps with a preview of every format and a kept draft; unreadable colours are fixed with one tap'
			},
			{
				scope: 'litfass',
				kind: 'added',
				text: 'The overview shows what to do next, what fits on each placement, and views, clicks and click rate over 7, 30 or 90 days'
			},
			{
				scope: 'litfass',
				kind: 'fixed',
				text: 'Saving, pausing and duplicating adverts failed, and texts in other languages were lost'
			},
			{
				scope: 'litfass',
				kind: 'fixed',
				text: 'Boosting or duplicating an advert charged Stars without asking'
			}
		]
	},
	{
		date: '2026-12-22',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'OSINT2 is a new research workspace: collect entities, grade them on the Admiralty scale and seal every step into a local evidence chain that can be verified'
			},
			{
				scope: 'bots',
				kind: 'added',
				text: 'The suggestion bot accepts your own LLM key via /key, so the editorial workbench runs on your provider and model instead of the shared server key'
			}
		]
	},
	{
		date: '2026-12-21',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: "The admin user overview shows each account's Telegram first name and optional username, stored with the account"
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'The SocMed, Litfass, Intel and Chart pages start directly with their content instead of repeating their title in a large header'
			},
			{
				scope: 'bots',
				kind: 'fixed',
				text: 'The Newsmix collector no longer forwards giveaway and crypto ads that push a Telegram bot'
			},
			{
				scope: 'bots',
				kind: 'added',
				text: 'The Newsmix collectors now follow channels linked from tracked sources when they have at least 30,000 subscribers, up to 100 per account'
			}
		]
	},
	{
		date: '2026-12-20',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'The changelog can be filtered by area and type or searched, groups entries by month, and keeps a filtered view in the URL so it can be shared'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The Intel dashboard draws the 30-day posting curve and the country monitor can be searched and sorted by sources, name or activity'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'A country page can copy its situation brief as plain text for a chat or a report, and steps to the next country without going back to the map'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The tools page lists the tools you opened recently and explains its keyboard shortcuts with ?, and SocMed pages can be pinned to the top'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Research paper pages now show what each paper establishes, deeper insights traced to their sections, and the full bibliography, linked where it carries an address'
			},
			{
				scope: 'general',
				kind: 'added',
				text: "The about page reach panel now shows the flagship channel's share of the network, subscribers per channel and the growth since the channel report"
			},
			{
				scope: 'viz',
				kind: 'fixed',
				text: "Viz result cards show the channel's display name instead of its username, and every date uses the site format (12 DEC 2026, 11:59)"
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Long paper pages link every part of the companion in their on-page navigation'
			},
			{
				scope: 'geo',
				kind: 'added',
				text: 'AI geolocation reads a photo or a video frame and proposes candidate places with coordinates, evidence and next checks - a candidate can be dropped onto the map with one click'
			},
			{
				scope: 'geo',
				kind: 'fixed',
				text: 'On phones the map no longer stacks an Export PNG button and an info icon over the MilitärNews branding in the top right'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Your profile links AI provider keys (OpenRouter, Anthropic, Google AI Studio, OpenAI): stored encrypted on the server, shown only as a masked hint, and used by your own analyses'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Adding an AI provider key now opens a small dialog where you pick the provider, and the card links to the docs page that explains what the keys are for'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Scrollbars follow the site theme with a branded accent thumb, including a high-contrast version when the system asks for more contrast'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Gift codes can be claimed a set number of times inside a validity window, and the admin page now lists every code with a detail page, claims chart and editing'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'The docs index no longer shows a page twice, and short links and converters now live inside the Litfass and SocMed pages'
			}
		]
	},
	{
		date: '2026-12-19',
		changes: [
			{
				scope: 'viz',
				kind: 'added',
				text: 'Media search has a new look: one panel for keyword and image search, collection pills with their counts, a date-range picker and a result grid that opens each match in a detail sheet'
			}
		]
	},
	{
		date: '2026-12-17',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'A bought pass now follows your Telegram account: after paying it is active on every device, without tapping an activation link'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The research pages read like a research note now: papers as a plain list, corpus figures in a table and each paper with its abstract, topics and details on one page'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The research page breaks the corpus down by every language and country the sources carry, not only Russia and Ukraine'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The MCP docs show your access token with one button, instead of copying the mn-access cookie from the browser developer tools'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The docs are quieter: no random-guide button, no cards jumping on hover, and the MCP access token sits in a code block with show and copy'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The home hero radar now covers the whole width and looks like a scope, with rings, ticks, a rotating sweep and blips - and the Browse the tools button is gone'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The interface is available in Ukrainian as well, next to German and English - pick it under Settings → Language'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The about page shows its reach and channel-report numbers in one dark radar panel: three big figures on top, the report below as a compact row'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The login page got an animated radar emblem around the logo - with a stronger sweep, glow and pulsing rings when it is opened inside Telegram'
			}
		]
	},
	{
		date: '2026-12-16',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'The framing research paper is deeper: every association now carries an interval, a corrected test and an effect size, with a regression that holds year, length and media kind constant and an audit of what the markers really detect'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The framing paper also measures sentiment now: a lexicon induced from the corpus itself, validated before use, linking the most positive posts to higher reaction rates but not higher forward rates'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'You can delete your account in the settings: type DELETE ME to confirm, and a pass that still runs is called out before it ends with the account'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Redeeming a gift now says what you got - the plan and its end date - and unboxes it in a small radar animation'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Dates no longer show up as 1 January 1970: times in seconds and milliseconds are told apart'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Accepting an editor invite greets you with a short welcome animation before your profile opens'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Shared links to invites, gift codes, pricing, research, docs and the other pages now show their own preview image'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Every page loads less code: only the texts a page actually shows are downloaded, not the whole translation set, and the Intel world map loads its country outlines together with the map'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'The research page opens right away and fills in the corpus figures once they are counted, instead of waiting for them'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'The Intel page no longer runs wider than the screen on phones'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'The radar and orbit animations on the home and about pages pause while they are scrolled out of view, which saves battery'
			}
		]
	},
	{
		date: '2026-12-15',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Intel and the live feed are one tool now: activity, the country monitor and the latest reports sit on the Intel page'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Short links live in litfass now: create, copy and check their clicks in the new Links tab, from the browser or the bot'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The converters are part of SocMed now: timestamps, coordinates and link cleaning sit under the toolkit'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'The latest reports on Intel no longer fail when one post is filed under several countries'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'The channel list shows the latest logged subscriber count instead of the handle'
			},
			{
				scope: 'litfass',
				kind: 'added',
				text: 'litfass has a new look: a real page header, tabs with counts, a compact advert list with an actions menu, and the short links in their own tab'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Intel is a proper dashboard now: the world map up top, activity and figures next to it, and the country monitor, channel ranking and latest reports side by side'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'SocMed has a new look: a clearer header, quick search and the tool finder side by side, and tidier tool pages'
			},
			{
				scope: 'chart',
				kind: 'added',
				text: 'Chart is redesigned: a real page header with the export buttons on top, chart types as a picker grid, grouped settings and a tidier data table'
			},
			{
				scope: 'geo',
				kind: 'added',
				text: 'Geo has a new control panel and map info panel: grouped tools with clear on states, a searchable map source list, and marker and legend sections that say when they are empty'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'The citation network has a new look: a proper page header, a cleaner figures strip, and a tidier channel panel and community list'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Profile and settings are redesigned: one identity card, clearer plan, usage and invite blocks, a switch for notifications, and settings grouped into appearance, language and more'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Research has a new layout: the papers come first, the corpus figures are tiles, and a jump bar leads through the long note; paper pages get a download card and links to the other papers'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'On a channel page the avatar, name and handle stay at the top while you scroll'
			},
			{
				scope: 'viz',
				kind: 'fixed',
				text: 'Scroll the viz results again: the page no longer cuts them off below the search bar'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Intel groups the same event across channels into stories: each channel name opens its original post on Telegram'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'The citation network filters by region, language, category, reliability, subscribers, official and feed channels, with a live count of what stays on the map'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'The citation network now shows the Newsmix channels too, linked to the sources whose posts are forwarded into them'
			}
		]
	},
	{
		date: '2026-12-14',
		changes: [
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Load the Newsmix stats page much faster: the history and the engagement ranking now arrive after the page instead of holding it up'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Show hourly figures in the 24-hour view of “What the sources posted”, with forwards stacked on top of the own posts'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Pick 24 hours, 7 days, 30 days, a year or all time for the collected history on the stats and channel pages'
			},
			{
				scope: 'chart',
				kind: 'added',
				text: 'MCP charts can now be requested as PNG instead of SVG'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Publish posts to the regional channels in German translation again, including photo and video captions'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Deliver photo and video posts to the regional channels instead of dropping them'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Merge the research papers into four longer ones on framing, verifying claims, audiences and retrieval; the Newsmix, Viz and MNChat papers now live inside them'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add bias-camp measurements to the research papers: framing markers and realised reach by filed group'
			}
		]
	},
	{
		date: '2026-12-13',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Rebuild the home page around the showcase, tools, bots and games'
			},
			{ scope: 'general', kind: 'added', text: 'Add a research page about the corpus' },
			{ scope: 'general', kind: 'added', text: 'Offer the four research papers as PDF downloads' },
			{ scope: 'general', kind: 'added', text: 'Link the research page from the about page' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Show the channel network on the about page as a constellation'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Rework the about page into who, what and why, with research at the bottom'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Gather all about-page statistics in one place and link them to Newsmix'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Redesign the research page as a research note with a corpus table'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Give every research paper its own page with abstract and topics'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Use blue chevrons on cards that lead to another page'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Clip long changelog entries in the settings card'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Use the display typeface only for page headlines and tool or paper titles'
			},
			{
				scope: 'viz',
				kind: 'fixed',
				text: 'Link the channel name to its Newsmix data instead of a separate button'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Make the error page compact and simpler'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Truncate long channel names with an ellipsis'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Keep long channel names inside the citations and network lists'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Make the navigation dock a little less transparent'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add five research papers on audiences, images, retrieval, collection and reliability'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add a paper on the language of the channel and its audience'
			},
			{ scope: 'general', kind: 'added', text: 'Give the nav dock a liquid glass look' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Load maps and image capture only when they are used'
			},
			{ scope: 'chart', kind: 'added', text: 'Export charts as SVG' },
			{
				scope: 'chart',
				kind: 'added',
				text: 'Watermark chart exports with MilitärNews and name the paper in the corner'
			},
			{ scope: 'newsmix', kind: 'fixed', text: 'Stack every stats grid on phones' },
			{ scope: 'viz', kind: 'fixed', text: 'Keep the closed details dialog out of the page' }
		]
	},
	{
		date: '2026-12-12',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Add a desktop navigation rail' },
			{ scope: 'general', kind: 'added', text: 'Add a live feed command center' },
			{ scope: 'general', kind: 'added', text: 'Add a read-only Telegram MCP server' },
			{ scope: 'general', kind: 'added', text: 'Add a skip link to the content' },
			{ scope: 'general', kind: 'added', text: 'Add knowledge search and ingest tools' },
			{ scope: 'general', kind: 'added', text: 'Add the knowledge base service' },
			{ scope: 'general', kind: 'added', text: 'Add time ranges to the stats activity chart' },
			{ scope: 'general', kind: 'added', text: 'Give the feed tool a branded mark' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Improve desktop keyboard and layout on charts and viz'
			},
			{ scope: 'general', kind: 'added', text: 'Keep a history of edited and deleted posts' },
			{ scope: 'general', kind: 'added', text: 'Let chart bars be clicked to keep their popup' },
			{ scope: 'general', kind: 'added', text: 'Let the overview window follow a day count' },
			{ scope: 'general', kind: 'added', text: "List an account's chats from the command line" },
			{ scope: 'general', kind: 'added', text: 'Mark each quick-search platform with its icon' },
			{
				scope: 'general',
				kind: 'added',
				text: "Point the quadlets at mn's Ollama and apps' Qdrant"
			},
			{ scope: 'general', kind: 'added', text: 'Record the media type of each post' },
			{ scope: 'general', kind: 'added', text: 'Serve viz collection stats from Qdrant' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Show how much is ingested into each viz collection'
			},
			{
				scope: 'general',
				kind: 'added',
				text: "Summarise a country's talking points from its texts"
			},
			{ scope: 'general', kind: 'added', text: 'Tell GIF animations apart from videos' },
			{ scope: 'general', kind: 'added', text: 'Use the desktop width on docs and changelog' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Use two columns for settings and profile on desktop'
			},
			{ scope: 'general', kind: 'added', text: 'Use two columns on desktop' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Give pricing a heading and pin the admin rail to the header'
			},
			{ scope: 'general', kind: 'fixed', text: 'Include only the used daisyUI components' },
			{ scope: 'general', kind: 'fixed', text: 'Load html2canvas only when exporting' },
			{ scope: 'general', kind: 'fixed', text: 'Name the daisyUI components by their real names' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Ship fonts as woff2 and preload the critical ones'
			},
			{ scope: 'general', kind: 'fixed', text: 'Stop the swipe-down from closing the Mini App' },
			{ scope: 'general', kind: 'fixed', text: "Unpack the woff2 fonts for the editor's exports" },
			{ scope: 'newsmix', kind: 'added', text: 'Drive the network search with the keyboard' },
			{ scope: 'newsmix', kind: 'added', text: 'Link every channel to its Newsmix page first' },
			{ scope: 'newsmix', kind: 'added', text: 'Make the engagement chart keyboard readable' },
			{ scope: 'newsmix', kind: 'added', text: 'Pick compare channels with a searchable combobox' },
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Rebuild the citation flow as an expandable citation map'
			},
			{ scope: 'newsmix', kind: 'added', text: "Show a channel's post history" },
			{ scope: 'newsmix', kind: 'added', text: 'Show avatars in the citation network' },
			{ scope: 'newsmix', kind: 'added', text: 'Show GIFs as their own media kind in the history' },
			{ scope: 'newsmix', kind: 'fixed', text: 'Stack the stats tiles and tidy the range chips' },
			{ scope: 'newsmix', kind: 'fixed', text: 'Use the desktop width for the Newsmix shell' },
			{
				scope: 'viz',
				kind: 'added',
				text: 'Add quick date ranges and a calendar to the date filter'
			},
			{ scope: 'viz', kind: 'added', text: 'Rebuild the result details as a real bottom sheet' },
			{ scope: 'viz', kind: 'added', text: 'Show the details sheet as a drawer on desktop' },
			{ scope: 'viz', kind: 'fixed', text: 'Wrap the date row instead of squeezing it' },
			{ scope: 'chart', kind: 'added', text: 'Open both chart modals as native dialogs' },
			{ scope: 'geo', kind: 'added', text: 'Move map markers with the keyboard' },
			{
				scope: 'litfass',
				kind: 'added',
				text: 'Give the manager real tabs and the wizard Enter-to-submit'
			}
		]
	},
	{
		date: '2026-12-11',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Contain the platform row and unify the search bar'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Give settings theme previews and a clearer hierarchy'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Give the toolkit a visible hero and structured sections'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Show the latest changes inside the changelog card'
			},
			{ scope: 'general', kind: 'added', text: 'Stop the history backfill at a fixed date' },
			{ scope: 'general', kind: 'fixed', text: 'Keep the toolkit inside narrow phone widths' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Strip SQL comments before splitting a schema script'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Use forward_origin instead of the deprecated forward_* fields'
			},
			{
				scope: 'fwd',
				kind: 'added',
				text: 'Give the shortener a header, ranked links and real empty states'
			},
			{ scope: 'fwd', kind: 'added', text: 'Round out the shortener with chart and feed polish' }
		]
	},
	{
		date: '2026-12-10',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Add fiscal, equality and press pillars to the power index'
			},
			{ scope: 'general', kind: 'added', text: 'Brief each country with a stability score' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Cover all European countries in the power index, with a fallback'
			},
			{ scope: 'general', kind: 'added', text: 'Drop the footer from the tool pages' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Embed the latest country reports in the situation brief'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Extend the power index to the countries the sources cover'
			},
			{ scope: 'general', kind: 'added', text: 'Give each country its own overview page' },
			{ scope: 'general', kind: 'added', text: 'Give each tool page its own social banner' },
			{ scope: 'general', kind: 'added', text: 'Link Pricing from the footer' },
			{ scope: 'general', kind: 'added', text: 'Share a country overview as an image' },
			{ scope: 'general', kind: 'added', text: 'Show the MNPX power index in the country brief' }
		]
	},
	{
		date: '2026-12-09',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Check channel names for look-alike letters and invisible characters'
			},
			{ scope: 'general', kind: 'added', text: 'Give Converters and Intel their own logos' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Cancel gift redirects on leave and translate theme hints after a language switch'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Close the quick search only on a click outside it'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Drop collector picks that paging or filtering hides'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Format the overview figures and label the feed glyphs'
			},
			{ scope: 'general', kind: 'fixed', text: 'Give the filter group a translated label' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Hand hover effects back after reveal animations and run tilt and magnetic physics at a fixed step'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Keep counters still under reduced motion when their value changes'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: "Keep the docs markdown out of every page's bundle"
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Keep the logo hover scale animated while images fade in'
			},
			{ scope: 'general', kind: 'fixed', text: 'Lay tool rows out horizontally again' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Make the quick search usable by keyboard and keep focus while filtering tools and docs'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Match accented tool names, list only matching sections and write the URL once typing pauses'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Never wrap or clip the hero call-to-action labels'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Place country bubbles at the centre of the largest landmass'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Read hemisphere letters on either side, never show 60 seconds and split seconds from milliseconds at 1e11'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Ship the MapLibre worker with the build so the map draws its countries and bubbles'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Show bare dates on their own day west of UTC and log the real short-link visitor'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Show channel logos in the top channels and never split an emoji initial'
			},
			{ scope: 'general', kind: 'fixed', text: 'Show icon-only tools in the tools menu' },
			{ scope: 'general', kind: 'fixed', text: "Show the local time in the site's language" },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Stop polling for the bot sign-in when leaving the page'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Stop the service worker from caching the home page'
			},
			{ scope: 'newsmix', kind: 'added', text: 'Colour the collected history by post type' },
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Build the network table only when it is opened and stop camera animations on leave'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Colour the score bars and history strips outside the network map'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Point the German factuality link at its docs section'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Respect reduced motion in the history strip and word cloud'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Stop the site transition from cancelling the avatar morph'
			},
			{
				scope: 'geo',
				kind: 'fixed',
				text: 'Track layer and price props reactively and label the colour swatches'
			},
			{
				scope: 'fwd',
				kind: 'fixed',
				text: 'Count never-clicked links only when the stats hold every link, and keep IPs masked'
			},
			{ scope: 'litfass', kind: 'added', text: 'Add A/B text variants to the advert form' },
			{
				scope: 'litfass',
				kind: 'added',
				text: 'Rework the advert form with field-level validation'
			},
			{
				scope: 'litfass',
				kind: 'fixed',
				text: 'Correct the live filter, period changes and CTR points, and let deletes be cancelled'
			},
			{
				scope: 'litfass',
				kind: 'fixed',
				text: 'Translate the CTR label and group digits in the daily table'
			}
		]
	},
	{
		date: '2026-12-08',
		changes: [
			{ scope: 'newsmix', kind: 'added', text: 'Latin names and sorted figures on channel lists' },
			{ scope: 'newsmix', kind: 'added', text: 'Transliterate channel names in their own language' }
		]
	},
	{
		date: '2026-12-07',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Accept ISO region codes in the region helpers' },
			{ scope: 'general', kind: 'added', text: 'Add a colour legend and empty hint to the map' },
			{ scope: 'general', kind: 'added', text: 'Add a duration converter' },
			{ scope: 'general', kind: 'added', text: 'Add converters for time, coordinates and links' },
			{ scope: 'general', kind: 'added', text: 'Add search shortcuts to the changelog' },
			{ scope: 'general', kind: 'added', text: 'Add the Intel map tool' },
			{ scope: 'general', kind: 'added', text: "Aggregate a channel's most frequent post words" },
			{ scope: 'general', kind: 'added', text: 'Call submissions pending submissions' },
			{ scope: 'general', kind: 'added', text: 'Count headline figures up with a spring' },
			{ scope: 'general', kind: 'added', text: 'Count languages in the overview tiles' },
			{ scope: 'general', kind: 'added', text: 'Deepen the fwd and admin statistics' },
			{ scope: 'general', kind: 'added', text: 'Deliver posts through the Telegram client' },
			{ scope: 'general', kind: 'added', text: 'Draw the Intel map with MapLibre' },
			{ scope: 'general', kind: 'added', text: 'Drop doc favoriting and tidy the mobile pager' },
			{ scope: 'general', kind: 'added', text: 'Fold changelog days into collapsible entries' },
			{ scope: 'general', kind: 'added', text: 'Give feed channels an avatar' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Give the converters and intel pages their tool logos'
			},
			{ scope: 'general', kind: 'added', text: 'Highlight changelog search matches' },
			{ scope: 'general', kind: 'added', text: 'Highlight search matches in tools and docs lists' },
			{ scope: 'general', kind: 'added', text: 'Keep the tools sort in the URL' },
			{ scope: 'general', kind: 'added', text: 'Map a delivered post to its stored record' },
			{ scope: 'general', kind: 'added', text: 'Map stored flag regions onto the world map' },
			{ scope: 'general', kind: 'added', text: 'Measure distance and bearing between points' },
			{ scope: 'general', kind: 'added', text: 'Mock a signed-in viewer for local testing' },
			{ scope: 'general', kind: 'added', text: 'Offer recent searches as chips' },
			{ scope: 'general', kind: 'added', text: 'Open doc images in a full-screen view' },
			{ scope: 'general', kind: 'added', text: 'Open or close every changelog day at once' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Orchestrate the processor pipeline behind an effects trait'
			},
			{ scope: 'general', kind: 'added', text: 'Pick search results with the arrow keys' },
			{ scope: 'general', kind: 'added', text: 'Pin the tools filter bar while scrolling' },
			{ scope: 'general', kind: 'added', text: 'Pop the selected search result with a spring' },
			{ scope: 'general', kind: 'added', text: 'Port album caption and anchor choice to Rust' },
			{ scope: 'general', kind: 'added', text: 'Port article extension assembly to Rust' },
			{ scope: 'general', kind: 'added', text: 'Port article fetching and parsing to Rust' },
			{ scope: 'general', kind: 'added', text: 'Port destination posting to Rust' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Port destination routing and posting choice to Rust'
			},
			{ scope: 'general', kind: 'added', text: 'Port extension dispatch and length limits' },
			{ scope: 'general', kind: 'added', text: 'Port giveaway handling to Rust' },
			{ scope: 'general', kind: 'added', text: 'Port post formatting to Rust' },
			{ scope: 'general', kind: 'added', text: 'Port the debloat pipeline to Rust' },
			{ scope: 'general', kind: 'added', text: 'Port the destination decision to Rust' },
			{ scope: 'general', kind: 'added', text: 'Port the duplicate gate to Rust' },
			{ scope: 'general', kind: 'added', text: 'Port the model fallback for routing' },
			{ scope: 'general', kind: 'added', text: "Port the pipeline's lookup cache to Rust" },
			{ scope: 'general', kind: 'added', text: 'Port the processor pipeline to Rust' },
			{ scope: 'general', kind: 'added', text: 'Port the routing LLM call to Rust' },
			{ scope: 'general', kind: 'added', text: 'Post extension articles with their photo' },
			{ scope: 'general', kind: 'added', text: 'Price Max higher and highlight it' },
			{ scope: 'general', kind: 'added', text: "Read each source's full history by default" },
			{ scope: 'general', kind: 'added', text: 'Read regions as ISO codes as well as flags' },
			{
				scope: 'general',
				kind: 'added',
				text: "Remove what's new, random tool and recent from home"
			},
			{ scope: 'general', kind: 'added', text: 'Reveal the cards as they scroll into view' },
			{ scope: 'general', kind: 'added', text: 'Search the changelog' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Shade regions by activity and feed the top channels'
			},
			{ scope: 'general', kind: 'added', text: 'Show languages, reach and untracked channels' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Show reading progress in the doc table of contents'
			},
			{ scope: 'general', kind: 'added', text: 'Sort the tools by recently used' },
			{ scope: 'general', kind: 'added', text: 'Swap the distance points' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Title every changelog day and document converters'
			},
			{ scope: 'general', kind: 'added', text: 'Translate word-cloud words once and cache them' },
			{ scope: 'general', kind: 'added', text: 'Wire source, patterns and footer lookups' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Wire the processor runtime over Telegram, the database and the caches'
			},
			{ scope: 'general', kind: 'fixed', text: 'Correct the extension limit test' },
			{ scope: 'general', kind: 'fixed', text: 'Give the app pages a heading' },
			{ scope: 'general', kind: 'fixed', text: 'Keep the channel compare page public' },
			{ scope: 'general', kind: 'fixed', text: 'List every changelog day without pagination' },
			{ scope: 'general', kind: 'fixed', text: 'Match ISO codes directly to countries' },
			{ scope: 'general', kind: 'fixed', text: 'Skip search params only while building' },
			{ scope: 'general', kind: 'fixed', text: 'Stop long titles from scrolling pages sideways' },
			{ scope: 'newsmix', kind: 'added', text: 'Add more activity figures to the stats page' },
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Animate the activity chart and make it keyboard friendly'
			},
			{ scope: 'newsmix', kind: 'added', text: "Chart a channel's monthly history" },
			{ scope: 'newsmix', kind: 'added', text: 'Compare two channels side by side' },
			{ scope: 'newsmix', kind: 'added', text: 'Copy a word-cloud word on click' },
			{ scope: 'newsmix', kind: 'added', text: "Count a channel's citations in full" },
			{ scope: 'newsmix', kind: 'added', text: 'Count the channel scores up and fill their bars' },
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Draw the engagement chart in when the figure changes'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: "Explain the rank badges next to a channel's figures"
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: "Filter a language's channel list by name, handle or region"
			},
			{ scope: 'newsmix', kind: 'added', text: 'Glide stats rows to their new place when sorting' },
			{ scope: 'newsmix', kind: 'added', text: 'Mark the years under the history chart' },
			{ scope: 'newsmix', kind: 'added', text: 'Rank channel figures against all channels' },
			{ scope: 'newsmix', kind: 'added', text: 'Rank engagement figures against all channels' },
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Rank figures by language and list channels per language'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Rework the stats page with jump links, history and linked facets'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: "Sample a channel's whole history for its word cloud"
			},
			{ scope: 'newsmix', kind: 'added', text: 'Score channels for advertisers and OSINT' },
			{ scope: 'newsmix', kind: 'added', text: "Show a channel's frequent post words as a cloud" },
			{ scope: 'newsmix', kind: 'added', text: 'Show a hover readout on the history chart' },
			{ scope: 'newsmix', kind: 'added', text: 'Show English word translations in the cloud' },
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Show logos and a swap button on the channel comparison'
			},
			{ scope: 'newsmix', kind: 'added', text: 'Show ranks next to the compared figures' },
			{ scope: 'newsmix', kind: 'added', text: 'Sort the language channel list in the browser' },
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Track the current section in the stats jump links'
			},
			{ scope: 'newsmix', kind: 'added', text: 'View the citation network in fullscreen' },
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Drop handles, emails and domains from frequent words'
			},
			{ scope: 'newsmix', kind: 'fixed', text: 'Drop payment asks from frequent words' },
			{ scope: 'newsmix', kind: 'fixed', text: 'Drop the old contact page that only redirected' },
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Keep footers and promo lines out of frequent words'
			},
			{ scope: 'newsmix', kind: 'fixed', text: 'Keep long text inside the channel page' },
			{ scope: 'viz', kind: 'added', text: 'Show the origin and repost history as a flow' },
			{
				scope: 'viz',
				kind: 'added',
				text: 'Show the source channel with an avatar in the result sheet'
			},
			{ scope: 'chart', kind: 'fixed', text: 'Give the chart app a page title' },
			{ scope: 'bots', kind: 'added', text: 'Show region codes as flags in forwarded posts' }
		]
	},
	{
		date: '2026-12-06',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Add alphabetical sorting to tools page' },
			{ scope: 'general', kind: 'added', text: 'Add animated stats strip to home page' },
			{ scope: 'general', kind: 'added', text: 'Add clear favorites action for docs' },
			{ scope: 'general', kind: 'added', text: 'Add clear favorites action on tools page' },
			{ scope: 'general', kind: 'added', text: 'Add clear history action for recent docs' },
			{ scope: 'general', kind: 'added', text: 'Add clear history action for recent tools' },
			{ scope: 'general', kind: 'added', text: 'Add command palette quick search' },
			{ scope: 'general', kind: 'added', text: 'Add copy link action to pricing page' },
			{ scope: 'general', kind: 'added', text: 'Add copy link buttons to changelog releases' },
			{ scope: 'general', kind: 'added', text: 'Add copy link buttons to doc headings' },
			{ scope: 'general', kind: 'added', text: 'Add copy-as-Markdown button to doc pages' },
			{ scope: 'general', kind: 'added', text: 'Add favorite docs filter and star buttons' },
			{ scope: 'general', kind: 'added', text: 'Add favorite star to doc article headers' },
			{ scope: 'general', kind: 'added', text: 'Add favorite tools filter and star buttons' },
			{ scope: 'general', kind: 'added', text: 'Add random tool button on home page' },
			{ scope: 'general', kind: 'added', text: 'Add scope filters to changelog page' },
			{ scope: 'general', kind: 'added', text: 'Add show more toggle to changelog' },
			{ scope: 'general', kind: 'added', text: 'Add slash shortcut to about channel search' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Glide list items when filtering, sorting or expanding'
			},
			{ scope: 'general', kind: 'added', text: 'Open first result with Enter in search' },
			{ scope: 'general', kind: 'added', text: 'Show a progress bar during page navigation' },
			{ scope: 'general', kind: 'added', text: 'Show clear and copy actions for filtered docs' },
			{ scope: 'general', kind: 'added', text: 'Show favorite tools on home page' },
			{ scope: 'general', kind: 'added', text: 'Show recently used tools on home page' },
			{ scope: 'general', kind: 'added', text: 'Show recently viewed docs' },
			{ scope: 'general', kind: 'fixed', text: 'Improve command palette dialog accessibility' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Polish navigation, search and progress bar behaviour'
			},
			{ scope: 'general', kind: 'fixed', text: 'Prevent recent-tracking effect loop' },
			{ scope: 'general', kind: 'fixed', text: 'Read search params only in the browser' }
		]
	},
	{
		date: '2026-12-05',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Add channel search to about page' },
			{ scope: 'general', kind: 'added', text: 'Add clear control to about channel search' },
			{ scope: 'general', kind: 'added', text: 'Add clear filters action to tools page' },
			{ scope: 'general', kind: 'added', text: 'Add copy link action to about page' },
			{ scope: 'general', kind: 'added', text: 'Add copy link button for filtered tools views' },
			{ scope: 'general', kind: 'added', text: 'Add copy link button to changelog page' },
			{ scope: 'general', kind: 'added', text: 'Add copy link button to doc pages' },
			{ scope: 'general', kind: 'added', text: 'Add copy link button to docs search results' },
			{ scope: 'general', kind: 'added', text: 'Add random guide button to docs index' },
			{ scope: 'general', kind: 'added', text: 'Add search clear buttons and random tool action' },
			{ scope: 'general', kind: 'added', text: 'Add search filter to docs index' },
			{ scope: 'general', kind: 'added', text: 'Add search filter to tools page' },
			{ scope: 'general', kind: 'added', text: 'Add section filters to docs index' },
			{ scope: 'general', kind: 'added', text: 'Add show more toggle on home page' },
			{ scope: 'general', kind: 'added', text: 'Add slash shortcut to focus search' },
			{ scope: 'general', kind: 'added', text: 'Add whats new teaser to the home page' },
			{ scope: 'general', kind: 'added', text: 'Show latest updates in home teaser' },
			{ scope: 'general', kind: 'added', text: 'Show masked visitor info in fwd recent clicks' },
			{ scope: 'general', kind: 'added', text: 'Show reading time on doc pages' },
			{ scope: 'general', kind: 'added', text: 'Show slash shortcut hint in search fields' },
			{ scope: 'general', kind: 'added', text: 'Sync docs search to the URL' },
			{ scope: 'general', kind: 'added', text: 'Sync tools filters to the URL' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Remove scroll progress bar and back-to-top button'
			},
			{ scope: 'general', kind: 'fixed', text: 'Replace UI emojis with fluent-emoji icons' },
			{ scope: 'general', kind: 'fixed', text: 'Use goto for URL filter sync' }
		]
	},
	{
		date: '2026-12-04',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Add a scroll progress bar at the top of pages' },
			{ scope: 'general', kind: 'added', text: 'Add cursor spotlight to project cards' },
			{ scope: 'general', kind: 'added', text: 'Add hover feedback to profile cards' },
			{ scope: 'general', kind: 'added', text: 'Add hover lift to about page social cards' },
			{ scope: 'general', kind: 'added', text: 'Add hover nudge to back-to-top button' },
			{ scope: 'general', kind: 'added', text: 'Add magnetic spring physics to hero buttons' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Add scroll reveals and hover lift to doc articles'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add scroll reveals and hover polish to brand page'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add scroll reveals and hover polish to licenses page'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add scroll reveals and subtle polish across pages'
			},
			{ scope: 'general', kind: 'added', text: 'Add scroll reveals to docs, changelog and footer' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Add shine hover effect to hero call-to-action buttons'
			},
			{ scope: 'general', kind: 'added', text: 'Add subtle hover feedback to about page cards' },
			{ scope: 'general', kind: 'added', text: 'Add subtle press feedback and image hover zoom' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Animate about page stats and reveal channel cards'
			},
			{ scope: 'general', kind: 'added', text: 'Reveal about page sections on scroll' },
			{ scope: 'general', kind: 'added', text: 'Show PWA install hint and add back-to-top button' },
			{ scope: 'general', kind: 'fixed', text: 'Prevent LoadingImage hydration mismatch' }
		]
	},
	{
		date: '2026-12-03',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Add a back-to-top button on long pages' },
			{ scope: 'general', kind: 'added', text: 'Add animated radar blips to the home hero' },
			{ scope: 'general', kind: 'added', text: 'Add scroll-reveal animations to the home page' },
			{ scope: 'general', kind: 'added', text: 'Add spring tilt physics to project cards' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Add view transitions and animated navigation menus'
			},
			{ scope: 'general', kind: 'fixed', text: 'Remove broken scroll-to-top button' }
		]
	},
	{
		date: '2026-12-02',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Add a Rust Newsmix collector with one instance per Telegram account'
			},
			{
				scope: 'general',
				kind: 'added',
				text: "Add a Tools page, lead the home page with three tools and drop the footer's app list"
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add channel analysis job for post languages, Latin names and automated profiles'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add channels to collect by username, resolved by the collector'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add click counts and an author filter to fwd links and stats, and language to Newsmix sources'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add Newsmix engagement endpoint with ERR, ERR24 and ER per channel'
			},
			{ scope: 'general', kind: 'added', text: 'Add Newsmix, fwd and litfass tools' },
			{
				scope: 'general',
				kind: 'added',
				text: "Backfill a year of every source's posts with views, reactions and text"
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Build round radar logos for every tool and fix the logo build paths'
			},
			{ scope: 'general', kind: 'added', text: 'Highlight code blocks at build time' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Join sources collected for statistics only and leave channels whose username was taken over'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Log browser errors to the server error log with the reference shown on the error page'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Read bias as a list of countries and serve channel categories and official marks'
			},
			{
				scope: 'general',
				kind: 'added',
				text: "Record each source's creation date and the invite link private channels post"
			},
			{
				scope: 'general',
				kind: 'added',
				text: "Record Telegram's verified, scam and fake marks of each source"
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Resolve channels to collect by username and record creation dates and invite links'
			},
			{ scope: 'general', kind: 'added', text: 'Send photos and videos of new posts to viz' },
			{
				scope: 'general',
				kind: 'added',
				text: "Show each tool's own logo on its docs page and in the docs navigation"
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Use the round radar SVG icons for the tools, docs and brand page'
			},
			{ scope: 'general', kind: 'fixed', text: 'Align the litfass footer with the page content' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Keep the site header above sticky search bars and their suggestions'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: "Never file another channel's profile under a source whose username was taken over"
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Read editor invite times in seconds so they no longer expire in 1970'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Use an allowed kind for the tool page footer entry'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Add a sortable engagement ranking to the stats page'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Add data API client for channel engagement and the ranking'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Add engagement grouping and change helpers with tests'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Add network helpers for link curves, partners, community summaries and labels'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Group network channels into communities with a bubble layout'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Let the figures and one timespan drive the engagement section, colour charts by trend and format chart dates'
			},
			{ scope: 'newsmix', kind: 'added', text: 'Link channel names wherever they are listed' },
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Redesign the network as community bubbles with a channel panel and list view'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Serve channel creation dates and invite links of private channels'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Show categories, official marks, post languages, topics and automated factuality, and allow several countries per channel'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Show channel creation dates and invite links of private channels'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Show ERR, ERR24 and ER with a trend chart on channel pages'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Show logos and link our channels in the audience section'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Animate network bubble sizes only without reduced motion'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: "Count citations only in a post's own text, not in Newsmix's source attribution"
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Keep the stats page within phone widths and tighten its tiles'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Leave channels under 1,000 subscribers out of the engagement ranking'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Truncate long channel names in the statistics and network tables'
			},
			{
				scope: 'viz',
				kind: 'added',
				text: 'Add an authenticated ingest endpoint with a bounded background queue'
			},
			{
				scope: 'viz',
				kind: 'added',
				text: 'Add collections to sightings, filter searches by collection and share the indexer'
			},
			{
				scope: 'viz',
				kind: 'added',
				text: 'Keep memes first and the default in the collection selector'
			},
			{
				scope: 'viz',
				kind: 'fixed',
				text: 'Drop repeated search results so the keyed result grid no longer crashes the page'
			},
			{
				scope: 'viz',
				kind: 'fixed',
				text: 'Fill missing channel usernames from the newsmix channel list'
			},
			{
				scope: 'viz',
				kind: 'fixed',
				text: 'Share one ONNX Runtime environment between the CLIP sessions'
			},
			{
				scope: 'viz',
				kind: 'fixed',
				text: 'Stop effects from looping on the form store when remembered tags are restored'
			},
			{
				scope: 'fwd',
				kind: 'added',
				text: 'List and delete short links created through MCP with the same pass'
			},
			{
				scope: 'litfass',
				kind: 'added',
				text: 'Add per-advert stats, pause, duplicate, search, sort and inline prices to the manager'
			},
			{
				scope: 'litfass',
				kind: 'added',
				text: "Sign in to litfass with the site's Telegram or Google login"
			}
		]
	},
	{
		date: '2026-12-01',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Add a configurable log level with lazy debug detail'
			},
			{ scope: 'general', kind: 'added', text: 'Add a searchable select component' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Add a shared tool header and clipboard helpers for the team tools'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add a site settings endpoint for the chart watermark'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add a users page with a detail view for identity, rank, usage and passes'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add admin endpoints for collector accounts and source assignment'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add admin user list and detail endpoints to the data API'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add an admin page for collector accounts, crawl runs and sources'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add asset catalogue, watermark variants and frame options to the brand template'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add channels the collector accounts follow as inactive sources'
			},
			{ scope: 'general', kind: 'added', text: 'Add fwd tool with statistics and link management' },
			{ scope: 'general', kind: 'added', text: 'Add fwd URL shortener endpoints and bot commands' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Add Newsmix overview, reliability fields and corroboration signals to the data API'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add pulse-to-fade loading images and MCP copy button'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Crawl every source daily for profile, activity and channel links'
			},
			{ scope: 'general', kind: 'added', text: 'Embed fwd-rs URL shortener with full history' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Group releases by scope and kind with bullet lists'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Keep the latest logged server errors in memory for admins'
			},
			{ scope: 'general', kind: 'added', text: 'List litfass as a tool that needs sign-in' },
			{ scope: 'general', kind: 'added', text: 'Merge the admin console overhaul' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Merge the brand asset editor and chart watermark setting'
			},
			{ scope: 'general', kind: 'added', text: 'Merge the profile page overhaul' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Merge the rewritten docs and the Handbook to Docs rename'
			},
			{ scope: 'general', kind: 'added', text: 'Merge the simpler auth state and rights model' },
			{ scope: 'general', kind: 'added', text: 'Merge the socmed and Fwd tool overhaul' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Organise the footer into tool, explore and legal columns'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Proxy MCP and short links through the site domain'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Read channel figures from the hourly collector samples'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Rebuild the admin area as one console with isolated sections'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Rebuild the profile as compact plan, invite and notification cards'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Record the identity with logins and track Stars purchases'
			},
			{ scope: 'general', kind: 'added', text: 'Redesign header and home page as a tool launcher' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Redesign the docs index and article pages with section nav, TOC and pager'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Redesign the toolkit with a tool finder, shared field values and copy actions'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Rename Maps to Geo and fwd to Fwd and drop Docs from the header'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Rename the handbook to docs across messages, projects and READMEs'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Report collector account status and follow source reassignments'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Resolve one viewer per request with named rights and a route table'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Rework /brand into an asset editor with downloads and watermark settings'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Rework the login page and name the legal terms accepted by signing in'
			},
			{ scope: 'general', kind: 'added', text: 'Run tartar behind the gateway; enrich error logs' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Sample post views, reactions and forwards for ERR and ERR24'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Share one client viewer store for sign-in and rights'
			},
			{
				scope: 'general',
				kind: 'added',
				text: "Show every channel's count and list Instagram and X separately on About"
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Show live channel reach, compact footer and align the tools'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Show the paywall notice on /pricing only when a tool sent the visitor there'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Show the sign-in Telegram account and email, blurred until tapped'
			},
			{ scope: 'general', kind: 'added', text: 'Show the watermark in several corners at once' },
			{ scope: 'general', kind: 'added', text: 'Show the X profiles as cards on the about page' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Store the chart watermark through the brand config endpoint'
			},
			{
				scope: 'general',
				kind: 'added',
				text: "Use the crawler's links, profiles and daily counts in the Newsmix data API"
			},
			{ scope: 'general', kind: 'fixed', text: 'Apply schema statement by statement' },
			{ scope: 'general', kind: 'fixed', text: 'Commit missing data service files' },
			{ scope: 'general', kind: 'fixed', text: 'Keep error pages scrollable on Geo and viz paths' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Keep reports across restarts and seed the report account'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Load the Telegram SDK only inside Telegram and reload cleanly after a deploy'
			},
			{ scope: 'general', kind: 'fixed', text: 'Log only server faults, not expected 4xx answers' },
			{ scope: 'general', kind: 'fixed', text: 'Make schema drops idempotent' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Make the status page show live service, server and database state'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Remove personal identifiers from fallback grants and tests'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Send signed-out visitors from gift links to the login and back'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Show round logos without boxes and keep image placeholders in their shape'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Stop navigation waiting on telemetry and prerender the login page'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Add a cached channel index with server-side filtering'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Add editorial reliability ratings with measured signals to channel pages'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Add German and English texts for the redesigned app'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Add section navigation, channel cards and synced favourites'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Merge the Newsmix redesign with a cached, paged channel index'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Read the overview, reliability and link signals from the data API'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Rebuild the channel index with shareable filters and paging'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Record channel subscribers and reach every hour in the collector'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Redesign the channel form with sections, a live preview and searchable selects'
			},
			{ scope: 'newsmix', kind: 'added', text: 'Redesign the channel page' },
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Redo the channel network with clusters, search and a focus panel'
			},
			{ scope: 'newsmix', kind: 'added', text: 'Share one form for adding and editing channels' },
			{ scope: 'newsmix', kind: 'added', text: 'Show how big Newsmix is on the stats page' },
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Show submissions and real diffs on the pending page'
			},
			{ scope: 'newsmix', kind: 'added', text: 'Trim the network payload and translate its texts' },
			{ scope: 'newsmix', kind: 'fixed', text: 'Fill the favourite heart when a channel is saved' },
			{ scope: 'newsmix', kind: 'fixed', text: 'Keep internal channel data away from non-admins' },
			{ scope: 'newsmix', kind: 'fixed', text: 'Let the CDN cache avatar redirects' },
			{ scope: 'viz', kind: 'fixed', text: 'Accept a comma-separated list of API keys' },
			{ scope: 'chart', kind: 'added', text: 'Draw the configured watermark in Chart and Geo' },
			{
				scope: 'fwd',
				kind: 'added',
				text: 'Stream links and stats, accept bare domains and only delete own links'
			},
			{
				scope: 'fwd',
				kind: 'fixed',
				text: 'Treat 204 answers as success so deleting a link works'
			},
			{
				scope: 'litfass',
				kind: 'added',
				text: 'Accept users forwarded by the site with a shared token'
			},
			{
				scope: 'litfass',
				kind: 'added',
				text: 'Add the advert manager at /litfass for signed-in users'
			},
			{
				scope: 'litfass',
				kind: 'added',
				text: 'Forward feeds and manager calls to the litfass server'
			},
			{
				scope: 'litfass',
				kind: 'added',
				text: 'Merge litfass into the site as a tool for signed-in users'
			},
			{
				scope: 'litfass',
				kind: 'added',
				text: 'Redesign the advert wizard and editor with sections, a live preview and searchable selects'
			},
			{
				scope: 'litfass',
				kind: 'fixed',
				text: 'Decode percent-encoded names forwarded by the site'
			}
		]
	},
	{
		date: '2026-11-30',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Add admin toolbar section and harden Newsmix' },
			{ scope: 'general', kind: 'added', text: 'Add app posters for all five web tools' },
			{ scope: 'general', kind: 'added', text: 'Add gift code creator subpage' },
			{ scope: 'general', kind: 'added', text: 'Add hourly channel samples and paid insights' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Add Rust workspace with shared core and subservices'
			},
			{ scope: 'general', kind: 'added', text: 'Add server health page and stop login redirects' },
			{ scope: 'general', kind: 'added', text: 'Add social media OSINT toolkit page' },
			{ scope: 'general', kind: 'added', text: 'Add Web Push opt-in and limit-reset hook' },
			{ scope: 'general', kind: 'added', text: 'Embed tartar-rs with full history' },
			{ scope: 'general', kind: 'added', text: 'Group dated releases by scope' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Move admin to database roles and add invite usernames'
			},
			{ scope: 'general', kind: 'added', text: 'Port OSINT toolkit into native routes' },
			{ scope: 'general', kind: 'added', text: 'Redesign about page and highlight flagship stats' },
			{ scope: 'general', kind: 'added', text: 'Rephrase about page and persist favorites' },
			{ scope: 'general', kind: 'added', text: 'Show live CPU, memory, disk and uptime' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Accept shared backend key for hosted health checks'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Correct HP Simplified glyph bounds and guard WebApp colors'
			},
			{ scope: 'general', kind: 'fixed', text: 'Embolden digits and normalise glyph spacing' },
			{ scope: 'general', kind: 'fixed', text: 'Install libstdc++ for the viz image build' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Link tool cards to integrated routes with shared login'
			},
			{ scope: 'general', kind: 'fixed', text: 'Make admin login independent of role API' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Prerender from entries so app routes stay dynamic'
			},
			{ scope: 'general', kind: 'fixed', text: 'Redraw the BlackedOut at sign' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Remove home back links, hide unlimited bar, load push lazily'
			},
			{ scope: 'general', kind: 'fixed', text: 'Remove scroll-linked header progress bar' },
			{ scope: 'general', kind: 'fixed', text: 'Restore time import for health endpoint' },
			{ scope: 'general', kind: 'fixed', text: 'Trust shared session and explain health outages' },
			{ scope: 'general', kind: 'fixed', text: 'Try each shared key when calling the data API' },
			{ scope: 'general', kind: 'fixed', text: 'Use a runtime image matching the builder glibc' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Use API_BASE_URL for all backend calls; restructure changelog by kind'
			},
			{ scope: 'general', kind: 'fixed', text: 'Use one site session for every app' },
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Resolve channel ids or usernames and add source notes'
			},
			{ scope: 'newsmix', kind: 'added', text: 'Show content language and fix schedules' },
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Simplify search UI and expose network on channel detail'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Use data API on hosted deploys and fix push import'
			},
			{ scope: 'viz', kind: 'fixed', text: 'Proxy thumbnails to avoid local network prompt' },
			{ scope: 'viz', kind: 'fixed', text: 'Restore collections endpoint and memes fallback' },
			{ scope: 'chart', kind: 'added', text: 'Add example picker and remove redundant controls' },
			{ scope: 'chart', kind: 'fixed', text: 'Show quarter markers on the x axis' },
			{
				scope: 'geo',
				kind: 'fixed',
				text: 'Fill remaining viewport instead of guessing header height'
			},
			{ scope: 'geo', kind: 'fixed', text: 'Fit map height below the site toolbar' }
		]
	},
	{
		date: '2026-11-29',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Add admin /set_cmd to MilitaerBot' },
			{ scope: 'general', kind: 'added', text: 'Add caching service worker and install hint' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Add daily rolling-limit card with projection marker'
			},
			{ scope: 'general', kind: 'added', text: 'Add dedicated @MilitaerBot login bot' },
			{ scope: 'general', kind: 'added', text: 'Add editor role, invite flow and admin telemetry' },
			{ scope: 'general', kind: 'added', text: 'Add English-month date and time formatter' },
			{ scope: 'general', kind: 'added', text: 'Add gift codes and a ten-invite Pro reward' },
			{ scope: 'general', kind: 'added', text: 'Add shared footer with settings and legal links' },
			{ scope: 'general', kind: 'added', text: 'Gate Newsmix and add Telegram WebApp login' },
			{ scope: 'general', kind: 'added', text: 'Grant roles equally by email or Telegram id' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Log session context and add Telegram error reports'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Make invites work for signed-in users and move logout'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Move plans into profile and add bot Stars purchases'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Move usage and referrals behind a server-side API'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Redo home and about pages with footer and SEO tags'
			},
			{ scope: 'general', kind: 'added', text: 'Report tool usage to shared admin telemetry' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Simplify to bot checkout and use the real Stars icon'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Store usage and referrals in Postgres; merge duplicate env keys'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Tell the MilitärNews story with animated TGStat section'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Add error handling and correct the data API workdir'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Allow Google OAuth redirects, add error pages and next-flow'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Allow the Google redirect origin and rebuild the error page'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Avoid payload name shadowing in Newsmix POST handler'
			},
			{ scope: 'general', kind: 'fixed', text: 'Build the PTB application before adding handlers' },
			{ scope: 'general', kind: 'fixed', text: 'Give the e2e server hook time to boot on runners' },
			{ scope: 'general', kind: 'fixed', text: 'Issue roles at login and refresh stale sessions' },
			{ scope: 'general', kind: 'fixed', text: 'Keep signed-in free users on the app gate' },
			{ scope: 'general', kind: 'fixed', text: 'Keep the bot token out of auth-bot logs' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Normalize telemetry timestamps before aggregating'
			},
			{ scope: 'general', kind: 'fixed', text: 'Redraw the BlackedOut section sign' },
			{ scope: 'general', kind: 'fixed', text: 'Remove the Telegram WebApp button' },
			{ scope: 'general', kind: 'fixed', text: 'Update lockfile for the chart workspace rename' },
			{ scope: 'newsmix', kind: 'added', text: 'Add public channel stats page' },
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Add related and similar channels with TGStat figures'
			},
			{ scope: 'newsmix', kind: 'added', text: 'Animate incoming and outgoing citation flows' },
			{ scope: 'newsmix', kind: 'added', text: 'Integrate Newsmix as native SvelteKit routes' },
			{ scope: 'newsmix', kind: 'fixed', text: 'Animate citation flows automatically' },
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Replace SQL proxy with concrete data API endpoints'
			},
			{ scope: 'viz', kind: 'fixed', text: 'Restore the collections migration in the backend' },
			{ scope: 'chart', kind: 'added', text: 'Add column, heatmap and step chart modes' },
			{ scope: 'chart', kind: 'added', text: 'Add pie mode and switch chart types with a select' },
			{
				scope: 'chart',
				kind: 'added',
				text: 'Rename charts to chart, add Area/Scatter and geo export'
			},
			{ scope: 'chart', kind: 'fixed', text: 'Remove settings gear from chart branding' }
		]
	},
	{
		date: '2026-11-28',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Add channel citation network view' },
			{ scope: 'general', kind: 'added', text: 'Add configurable admin watermarks' },
			{ scope: 'general', kind: 'added', text: 'Add editable SVG export and real font digits' },
			{ scope: 'general', kind: 'added', text: 'Add German umlauts and sharp s to BlackedOut' },
			{ scope: 'general', kind: 'added', text: 'Add HTTP MCP server for geo drawings and charts' },
			{ scope: 'general', kind: 'added', text: 'Add mock mode with throwaway PGlite database' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Add profile, referrals and shared watermark settings'
			},
			{ scope: 'general', kind: 'added', text: 'Add read-only asset downloads page' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Add seven channels and refocus stats on the channels'
			},
			{ scope: 'general', kind: 'added', text: 'Add Telegram and Google login to mn-sv' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Awesome visual workflow pipeline with step icons and animated track'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Checked spots, OSM/Overpass search, extra layers and 3D buildings'
			},
			{ scope: 'general', kind: 'added', text: 'Complete font coverage and add font selector' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Dedicated advert editor page and step-by-step creation'
			},
			{ scope: 'general', kind: 'added', text: 'Dedicated date-grouped changelog page' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Deeper manager analytics with ranges, deltas and breakdowns'
			},
			{ scope: 'general', kind: 'added', text: 'English URLs, site polish, and app icons' },
			{ scope: 'general', kind: 'added', text: 'Gate paid apps by plan with a Pro daily quota' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Highlight code samples, polish ad previews, link Militär News'
			},
			{ scope: 'general', kind: 'added', text: 'In-app setup guide and /post command' },
			{ scope: 'general', kind: 'added', text: 'Installable PWA with service worker caching' },
			{ scope: 'general', kind: 'added', text: 'Link ptb-kit as a project with its own logo' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Marketplace, boosts, tracking IDs, A/B creatives and daily digest'
			},
			{ scope: 'general', kind: 'added', text: 'More brand logos' },
			{ scope: 'general', kind: 'added', text: 'Move tg-nn in and add subscriber statistics' },
			{ scope: 'general', kind: 'added', text: 'Open viz, geo and charts under site subpaths' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Paraglide i18n with browser locale and mn-sv dark theme'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Paraglide locales with browser detection and language setting'
			},
			{ scope: 'general', kind: 'added', text: 'Proxy the feed under /litfass via Vercel' },
			{ scope: 'general', kind: 'added', text: 'Real Telegram channel avatars in the overview' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Restore radar, use brand fonts and verify Stars payments'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Rethink UI with Lucide icons and Telegram sign-up'
			},
			{ scope: 'general', kind: 'added', text: 'Rounded app icon' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Separate Tools/Games sections, channel overview, TGStat stats, advertiser flow'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Settings, about and legal pages, Telegram theme and compact layout'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Stars payments, campaign stats, free-ad opt-in; simplify UI'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Stars plans, channel additions and history record'
			},
			{ scope: 'general', kind: 'added', text: 'Styled 404 and error pages' },
			{
				scope: 'general',
				kind: 'added',
				text: 'SvelteKit landing page, feed proxy and Telegram ad manager'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Telegram login page and 401 redirect for the manager'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Telegram theming, settings page with changelog, about page'
			},
			{ scope: 'general', kind: 'added', text: 'Use @militaernewskontakt as support contact' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Use real logos, move generator in and fix umlaut spacing'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Verified join tasks with non-skippable interstitials'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Video adverts from Telegram posts with modal/fullscreen interstitials'
			},
			{ scope: 'general', kind: 'fixed', text: 'Canonical URL is militaernews.vercel.app' },
			{ scope: 'general', kind: 'fixed', text: 'Correct bottom-nav icon sizing' },
			{ scope: 'general', kind: 'fixed', text: 'Guard the dev API origin in vite config' },
			{ scope: 'general', kind: 'fixed', text: 'Keep Python sources out of the Vercel build' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Keep tool logos icon-only and restore footer artwork'
			},
			{ scope: 'general', kind: 'fixed', text: 'Prerender both pages without a fallback' },
			{ scope: 'general', kind: 'fixed', text: 'Put config in the site root directory' },
			{ scope: 'general', kind: 'fixed', text: 'Redraw the BlackedOut ampersand' },
			{ scope: 'general', kind: 'fixed', text: 'Remove bun lint from the Vercel build command' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Restore original logos and tighten charts/viz layouts'
			},
			{ scope: 'general', kind: 'fixed', text: 'Route /login to the prerendered page' },
			{ scope: 'general', kind: 'fixed', text: 'Use site as the build root directory' },
			{ scope: 'newsmix', kind: 'added', text: 'Move mix app in, add sources and brand masters' },
			{ scope: 'viz', kind: 'added', text: 'Show origin and reposts for Max and admins' },
			{ scope: 'geo', kind: 'added', text: 'Use MiniMap providers and add a licences page' },
			{
				scope: 'bots',
				kind: 'added',
				text: 'Main menu, campaign stats, Stars and free-ad controls'
			}
		]
	},
	{
		date: '2026-11-27',
		changes: [
			{ scope: 'general', kind: 'added', text: 'English handbook, Apps section and site polish' }
		]
	},
	{
		date: '2026-11-24',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Brand: logos and social images in the radar look, from a small JSON config'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Brand: show the spammer dumped head first into the trash can'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'House adverts for web and Telegram bots from one JSON feed'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Management bot, placements matched by content, styled adverts, stats, CI and landing page'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Overview of the MilitärNews tools for editors and customers'
			},
			{ scope: 'general', kind: 'added', text: 'Radar icons for Newsmix, viz and Tartaros' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Statistics endpoints for placements and for admin dashboards'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Tartaros icon in the radar colours, a spammer tossed into the trash'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Load daisyUI again so sheets, header and buttons get their surfaces; new radar icon'
			},
			{
				scope: 'bots',
				kind: 'added',
				text: 'German translation from res/strings, loaded with ptb-kit'
			},
			{
				scope: 'bots',
				kind: 'added',
				text: "Handle commands and add an admin /set_cmd for the bot's profile and menu"
			},
			{ scope: 'bots', kind: 'fixed', text: 'Compare admin ids as unsigned Telegram ids' }
		]
	},
	{
		date: '2026-11-12',
		changes: [
			{
				scope: 'bots',
				kind: 'added',
				text: 'Add /chats command that makes each collector account dump all its chats'
			},
			{
				scope: 'bots',
				kind: 'added',
				text: 'Route IT/cyber/AI posts to the IT is interesting topic channel'
			}
		]
	},
	{
		date: '2026-10-13',
		changes: [{ scope: 'general', kind: 'added', text: 'Add collection selector to search UI' }]
	},
	{
		date: '2026-10-05',
		changes: [
			{
				scope: 'bots',
				kind: 'fixed',
				text: "Stop MyMemory 'auto' source error text from leaking into captions"
			}
		]
	},
	{
		date: '2026-10-01',
		changes: [
			{
				scope: 'bots',
				kind: 'fixed',
				text: 'Add heartbeat watchdog to recover from silently wedged pyrogram clients'
			}
		]
	},
	{
		date: '2026-09-30',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Ignore rustfs.env' },
			{ scope: 'general', kind: 'added', text: 'Limit image uploads to 4 MB' },
			{ scope: 'general', kind: 'added', text: 'Only allow image uploads' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Serve thumbnails from the api and import the legacy Qdrant collection'
			},
			{ scope: 'general', kind: 'added', text: 'Switch to the viz-rs reverse search API' }
		]
	},
	{
		date: '2026-09-22',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Declare color-scheme explicitly to stop browser auto-dark rewriting'
			},
			{ scope: 'general', kind: 'added', text: 'Force LF line endings for tracked text files' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Redesign search header, add image crop picker and result persistence'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Reinstate the Backup button using the real backup_msg_id field'
			},
			{ scope: 'general', kind: 'added', text: 'Remove the fabricated Backup button' },
			{
				scope: 'general',
				kind: 'added',
				text: "Return backup_msg_id, looked up from tg-nn's posts table"
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Add hero search state, fix panel theming, shrink crop uploads'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fix broken history-image fetch, actively self-update the service worker'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fix stale service worker deploys, add upload size error, kill hero flash'
			}
		]
	},
	{
		date: '2026-09-16',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Add API-key auth, configurable CORS/Qdrant URL, Telegram post watcher'
			},
			{
				scope: 'general',
				kind: 'added',
				text: "Don't fail the whole search when a result's channel isn't in sources"
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Log the real cause behind AppError::Unknown instead of discarding it'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Rearrange search header: type/collection top-left, history top-right, date+search+button below'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Redesign UI, hide backend behind server-side proxy, add Telegram Mini App support'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fix resnet34 weights never being mounted/loadable in the runtime container'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Rewrite telegram.rs for grammers 0.10 (Codeberg), fix collection route/Dockerfile'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Widen date range field and fix filename truncation'
			}
		]
	},
	{
		date: '2026-09-15',
		changes: [
			{
				scope: 'bots',
				kind: 'fixed',
				text: 'Preserve mediagroup grouping from collector to destination'
			}
		]
	},
	{
		date: '2026-09-13',
		changes: [{ scope: 'bots', kind: 'fixed', text: 'Repair broken translation fallback chain' }]
	},
	{
		date: '2026-09-11',
		changes: [
			{
				scope: 'bots',
				kind: 'added',
				text: 'Add more LLM fallback models and a second Google Translate client'
			},
			{
				scope: 'bots',
				kind: 'fixed',
				text: "Don't post untranslated English text when all translators fail"
			}
		]
	},
	{
		date: '2026-09-09',
		changes: [
			{
				scope: 'bots',
				kind: 'fixed',
				text: 'Replace nonexistent Message.giveaway_result with giveaway_completed'
			},
			{
				scope: 'bots',
				kind: 'fixed',
				text: 'Represent pending posts with destination=NULL, not a fake channel'
			},
			{
				scope: 'bots',
				kind: 'fixed',
				text: 'Stop logging full environment (leaked DB password, API keys)'
			},
			{
				scope: 'bots',
				kind: 'fixed',
				text: 'Upsert posts instead of plain insert to avoid pkey conflicts'
			}
		]
	},
	{
		date: '2026-09-08',
		changes: [
			{ scope: 'bots', kind: 'added', text: 'Report errors to the shared ptb-* Telegram log group' }
		]
	},
	{
		date: '2026-09-07',
		changes: [
			{
				scope: 'bots',
				kind: 'fixed',
				text: 'Startup crashes in collector/processor (never actually ran)'
			}
		]
	},
	{
		date: '2026-09-05',
		changes: [
			{
				scope: 'bots',
				kind: 'fixed',
				text: 'Cascade translation fallbacks instead of trusting Google blindly'
			},
			{ scope: 'bots', kind: 'fixed', text: "Don't drop forwarded giveaways in collector" },
			{ scope: 'bots', kind: 'fixed', text: 'Exclude forwarded messages from collector' }
		]
	},
	{
		date: '2026-09-04',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Consolidate to a single database' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Hide top toolbar on mobile, move its tools into the bottom sheet'
			},
			{ scope: 'general', kind: 'added', text: 'More tg styling' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Wire up Sun button, drop Compass, add shadow-based time estimation'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Mobile menu now a bottom sheet, no more blur over the menu itself'
			}
		]
	},
	{
		date: '2026-09-03',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'POST /api/render - chart config in, PNG image out'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'POST /api/render - marker coordinates in, PNG image out'
			},
			{ scope: 'general', kind: 'added', text: "Proxy ptb-suggest's newsmix data feed" },
			{
				scope: 'general',
				kind: 'added',
				text: 'Replace sharp with Bun.Image, bump dependencies, add per-item loading spinner to search results'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Revert: drop server-side /api/render, Puppeteer/Chromium not needed'
			},
			{ scope: 'general', kind: 'fixed', text: 'Dependency bump, some mapping fixes' }
		]
	},
	{
		date: '2026-04-29',
		changes: [
			{
				scope: 'bots',
				kind: 'added',
				text: 'Add poll forwarding with source details to POLL_DESTINATION'
			},
			{
				scope: 'bots',
				kind: 'added',
				text: 'Forward giveaways via backup channel to GIVEAWAY_DESTINATION'
			},
			{
				scope: 'bots',
				kind: 'added',
				text: 'Forward polls via backup channel to POLL_DESTINATION'
			},
			{ scope: 'bots', kind: 'fixed', text: 'Db pool fixes' }
		]
	},
	{
		date: '2026-03-28',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Added telegram login' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Implement Telegram login with callback and update user schema'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Integrate Telegram Web App SDK and initialization'
			},
			{ scope: 'general', kind: 'added', text: 'Lock cock' },
			{ scope: 'general', kind: 'added', text: 'Telegram login with callback' },
			{ scope: 'general', kind: 'fixed', text: 'Dependency fix' }
		]
	},
	{
		date: '2026-03-15',
		changes: [
			{
				scope: 'bots',
				kind: 'added',
				text: 'Enhance: Collector saves reply IDs, Processor supports MediaGroups, Replies and Extensions'
			}
		]
	},
	{
		date: '2026-03-11',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Color change' },
			{ scope: 'general', kind: 'added', text: 'K' },
			{ scope: 'general', kind: 'added', text: 'Mhm' },
			{ scope: 'general', kind: 'added', text: 'Tofixed' },
			{ scope: 'general', kind: 'added', text: 'Ugh' }
		]
	},
	{
		date: '2026-03-10',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Add marker import/export, nato symbols and full-size map'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add marker placement and external data sources integration'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add streetview places layer to assist with geolocating'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add StreetView, Leaflet, Infrastructure Search, Ruler and Checked Location status'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Complete integration of all maps from ptb-mn repository'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Enable google street view without api key via iframe embed'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Implement advanced Leaflet mapping, area measurement, and PNG export'
			},
			{ scope: 'general', kind: 'added', text: 'Integrate grouped maps from ptb-mn repository' },
			{ scope: 'general', kind: 'added', text: 'Synchronize map position across all views' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Transform into professional OSINT geolocalization tool'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Correct marker positioning and add NASA EONET as free alternative'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: "Disable SSR to resolve 'window is not defined' error in Leaflet/Sveaflet"
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fix SSR issues in LeafletMap.svelte and add leaflet-geometryutil'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Increase plus menu z-index to 4000 for maximum visibility'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Map visibility and initialization in LeafletMap.svelte'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Replace all DaisyUI base colors with Tailwind Slate palette'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Replace direct Leaflet imports with Sveaflet to fix SSR window error'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Replace invalid DaisyUI color classes (bg-base-900, bg-base-800, bg-base-700)'
			},
			{ scope: 'general', kind: 'fixed', text: 'Set map containers to lowest z-index layer' },
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Tile url syntax and refactor UI for max map space'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Use exact vite and svelte config from working doener-sv project'
			},
			{ scope: 'general', kind: 'fixed', text: 'Z-index, event handling and search markers' }
		]
	},
	{
		date: '2026-03-04',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Add line charts' },
			{ scope: 'general', kind: 'added', text: 'Datatypes for table cells' },
			{ scope: 'general', kind: 'added', text: 'Editing table cells' },
			{ scope: 'general', kind: 'added', text: 'Fixing cell editing' },
			{ scope: 'general', kind: 'added', text: 'Making chart cleaner' },
			{ scope: 'general', kind: 'added', text: 'Table for inputs' },
			{ scope: 'general', kind: 'added', text: 'Ui simplifications' }
		]
	},
	{
		date: '2026-02-23',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Apply .gitattributes normalization (LF line endings)'
			},
			{ scope: 'general', kind: 'added', text: 'Fixing keys for loops' },
			{ scope: 'general', kind: 'added', text: 'Keys for loops' }
		]
	},
	{
		date: '2026-01-16',
		changes: [
			{ scope: 'bots', kind: 'added', text: 'Additional logging' },
			{ scope: 'bots', kind: 'added', text: 'Avoid cpation length errors' },
			{ scope: 'bots', kind: 'added', text: 'Llm based routing' },
			{ scope: 'bots', kind: 'added', text: 'Wtf?' },
			{ scope: 'bots', kind: 'fixed', text: 'Performance improvements' }
		]
	},
	{
		date: '2026-01-15',
		changes: [{ scope: 'bots', kind: 'added', text: 'Source extraction' }]
	},
	{
		date: '2025-12-03',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Avatars for pending and submission' },
			{
				scope: 'general',
				kind: 'added',
				text: 'Files upload for diting, fixing schemas to either go for invite or username'
			},
			{ scope: 'general', kind: 'added', text: 'Fixing file uploads' },
			{ scope: 'general', kind: 'added', text: 'Removing files if not needed anymore' },
			{ scope: 'general', kind: 'added', text: 'Sharing' },
			{ scope: 'general', kind: 'added', text: 'Toggle favorite' },
			{ scope: 'general', kind: 'fixed', text: 'Fix import' }
		]
	},
	{
		date: '2025-12-02',
		changes: [{ scope: 'general', kind: 'added', text: 'Adding bloats, loading public avatar' }]
	},
	{
		date: '2025-12-01',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Auth' },
			{ scope: 'general', kind: 'added', text: 'Editing and submitting channels' }
		]
	},
	{
		date: '2025-11-24',
		changes: [{ scope: 'general', kind: 'added', text: 'Adding meta pages' }]
	},
	{
		date: '2025-11-18',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Make this a pwa' },
			{ scope: 'general', kind: 'added', text: 'Making it pwa' },
			{ scope: 'general', kind: 'added', text: 'More tasteful ui' },
			{ scope: 'general', kind: 'added', text: 'Using drizzle now' }
		]
	},
	{
		date: '2025-11-17',
		changes: [{ scope: 'bots', kind: 'added', text: 'Add /refresh' }]
	},
	{
		date: '2025-11-12',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Making it a pwa' },
			{ scope: 'general', kind: 'added', text: 'Trying better drag on mobile' },
			{ scope: 'general', kind: 'fixed', text: 'Fix?' }
		]
	},
	{
		date: '2025-11-10',
		changes: [
			{ scope: 'bots', kind: 'added', text: 'Adding db cache' },
			{ scope: 'bots', kind: 'added', text: 'Using locks for mssage processing' }
		]
	},
	{
		date: '2025-11-08',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Cuatomizable legend colors' },
			{ scope: 'general', kind: 'added', text: 'Export works' },
			{ scope: 'general', kind: 'added', text: 'More padding to right' },
			{ scope: 'general', kind: 'fixed', text: 'Background fix' }
		]
	},
	{
		date: '2025-10-09',
		changes: [{ scope: 'general', kind: 'added', text: 'A' }]
	},
	{
		date: '2025-09-25',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Meh select' },
			{ scope: 'general', kind: 'added', text: 'Nicer ui' },
			{ scope: 'general', kind: 'added', text: 'Pretty' },
			{ scope: 'general', kind: 'added', text: 'Search without debounce' },
			{ scope: 'general', kind: 'added', text: 'Use db' },
			{ scope: 'general', kind: 'fixed', text: 'Fix height' },
			{ scope: 'general', kind: 'fixed', text: 'Heeight fix' }
		]
	},
	{
		date: '2025-09-24',
		changes: [{ scope: 'general', kind: 'added', text: 'Trying' }]
	},
	{
		date: '2025-08-18',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Fab' },
			{ scope: 'general', kind: 'added', text: 'Hhm' },
			{ scope: 'general', kind: 'added', text: 'Mobile nav' },
			{ scope: 'general', kind: 'added', text: 'Ups' }
		]
	},
	{
		date: '2025-07-28',
		changes: [{ scope: 'general', kind: 'added', text: 'Search works' }]
	},
	{
		date: '2025-07-27',
		changes: [
			{ scope: 'general', kind: 'added', text: 'FUCK SUPERFORMS' },
			{ scope: 'general', kind: 'added', text: 'Needs more fixing aaaaaaaaa' }
		]
	},
	{
		date: '2025-07-26',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Fiddle' },
			{ scope: 'general', kind: 'added', text: 'Img as base64' },
			{ scope: 'general', kind: 'added', text: 'Querying dates, tags' }
		]
	},
	{
		date: '2025-07-25',
		changes: [{ scope: 'general', kind: 'added', text: 'Random ui fun' }]
	},
	{
		date: '2025-07-19',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Capture screen' },
			{ scope: 'general', kind: 'added', text: 'Clr' },
			{ scope: 'general', kind: 'added', text: 'Cookie banner' },
			{ scope: 'general', kind: 'added', text: 'Export, but sadly without iframe' },
			{ scope: 'general', kind: 'added', text: 'Fixies' },
			{ scope: 'general', kind: 'added', text: 'Fuc this' },
			{ scope: 'general', kind: 'added', text: 'Idk' },
			{ scope: 'general', kind: 'added', text: 'Migrate to vercel' },
			{ scope: 'general', kind: 'added', text: 'Saving state' },
			{ scope: 'general', kind: 'added', text: 'Switching mapds' }
		]
	},
	{
		date: '2025-07-18',
		changes: [
			{ scope: 'general', kind: 'added', text: 'First commit' },
			{ scope: 'general', kind: 'added', text: 'Legend' },
			{ scope: 'general', kind: 'added', text: 'Playing' }
		]
	},
	{
		date: '2025-06-26',
		changes: [
			{ scope: 'bots', kind: 'added', text: 'Trying to figure out why it does not run' },
			{ scope: 'bots', kind: 'fixed', text: 'Fix db' }
		]
	},
	{
		date: '2025-06-25',
		changes: [{ scope: 'bots', kind: 'added', text: 'Migrate to asyncpg' }]
	},
	{
		date: '2025-06-09',
		changes: [{ scope: 'bots', kind: 'added', text: 'Migrating to podman' }]
	},
	{
		date: '2025-06-08',
		changes: [{ scope: 'general', kind: 'fixed', text: 'Fixes' }]
	},
	{
		date: '2025-05-09',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Play with frontend podman' },
			{ scope: 'general', kind: 'added', text: 'Trying frontend' },
			{ scope: 'general', kind: 'added', text: 'Works locally now' }
		]
	},
	{
		date: '2025-05-01',
		changes: [{ scope: 'general', kind: 'added', text: 'Fun with podman' }]
	},
	{
		date: '2025-04-12',
		changes: [{ scope: 'general', kind: 'added', text: 'Moving to docker' }]
	},
	{
		date: '2025-02-16',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Fixing frontend' },
			{ scope: 'general', kind: 'added', text: 'Trying to change form' }
		]
	},
	{
		date: '2025-02-14',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Adding frontend' },
			{ scope: 'general', kind: 'added', text: 'Extracting from tg' }
		]
	},
	{
		date: '2025-02-12',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Qdrant kinda works' },
			{ scope: 'general', kind: 'added', text: 'Qdrant works' }
		]
	},
	{
		date: '2025-02-11',
		changes: [{ scope: 'general', kind: 'added', text: 'Resnet34' }]
	},
	{
		date: '2024-10-27',
		changes: [{ scope: 'general', kind: 'added', text: 'Handling joining' }]
	},
	{
		date: '2024-08-26',
		changes: [{ scope: 'general', kind: 'added', text: 'Handling abbreviations' }]
	},
	{
		date: '2024-07-05',
		changes: [{ scope: 'general', kind: 'added', text: 'Handling is_spread' }]
	},
	{
		date: '2024-06-03',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Minor' },
			{ scope: 'general', kind: 'added', text: 'Simplifying db' },
			{ scope: 'general', kind: 'added', text: 'Switching to pyrogram fork' }
		]
	},
	{
		date: '2024-05-30',
		changes: [{ scope: 'general', kind: 'fixed', text: 'Trying to fix' }]
	},
	{
		date: '2023-04-18',
		changes: [
			{ scope: 'general', kind: 'fixed', text: 'Fix -- but somehow DB doesnt quite owkr anymore?' }
		]
	},
	{
		date: '2023-04-16',
		changes: [{ scope: 'general', kind: 'added', text: 'Still not perfect, but should work now' }]
	},
	{
		date: '2023-04-15',
		changes: [{ scope: 'general', kind: 'fixed', text: 'Fixes, refactoring' }]
	},
	{
		date: '2023-04-10',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Initial' },
			{ scope: 'general', kind: 'added', text: 'Using secrets now' }
		]
	},
	{
		date: '2023-03-09',
		changes: [{ scope: 'general', kind: 'fixed', text: 'More fixes' }]
	},
	{
		date: '2023-03-08',
		changes: [{ scope: 'general', kind: 'fixed', text: 'Needs fix for emoji' }]
	},
	{
		date: '2023-03-01',
		changes: [{ scope: 'general', kind: 'added', text: 'Fixing a couple things' }]
	},
	{
		date: '2023-02-28',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Added destinations, improved multiaccounting' }
		]
	},
	{
		date: '2023-02-27',
		changes: [{ scope: 'general', kind: 'fixed', text: 'Fix crawl' }]
	},
	{
		date: '2023-02-26',
		changes: [{ scope: 'general', kind: 'fixed', text: 'Fix, militarnij crawl' }]
	},
	{
		date: '2023-02-22',
		changes: [{ scope: 'general', kind: 'fixed', text: 'Fix, trying militarnij crawl' }]
	},
	{
		date: '2022-07-25',
		changes: [{ scope: 'general', kind: 'added', text: 'Users by id' }]
	},
	{
		date: '2022-07-22',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Cnnot bind - address already in use' },
			{ scope: 'general', kind: 'added', text: 'Create rust.yml' },
			{ scope: 'general', kind: 'added', text: 'Docker fiddling' },
			{ scope: 'general', kind: 'added', text: 'Removed webhook' }
		]
	},
	{
		date: '2022-07-21',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Fiddling' },
			{ scope: 'general', kind: 'added', text: 'Server + bot work locally' },
			{ scope: 'general', kind: 'added', text: 'Webhook locally' }
		]
	},
	{
		date: '2022-07-11',
		changes: [{ scope: 'general', kind: 'added', text: 'Should work now' }]
	},
	{
		date: '2022-07-10',
		changes: [
			{ scope: 'general', kind: 'added', text: 'Base structure works' },
			{ scope: 'general', kind: 'added', text: 'Webhook not functional yet' }
		]
	},
	{
		date: '2022-07-09',
		changes: [{ scope: 'general', kind: 'added', text: 'Tartaros-Telegram' }]
	},
	{
		date: '2022-07-06',
		changes: [{ scope: 'general', kind: 'added', text: 'Actix works' }]
	},
	{
		date: '2022-07-03',
		changes: [{ scope: 'general', kind: 'added', text: 'Initial commit' }]
	}
];

/** Group one release by scope, then by kind (new before fixed), keeping entry order. */
export function groupRelease(release: Release): ScopeGroup[] {
	return SCOPES.map((scope) => ({
		scope,
		kinds: KINDS.map((kind) => ({
			kind,
			changes: release.changes.filter((c) => c.scope === scope && c.kind === kind)
		})).filter((group) => group.changes.length > 0)
	})).filter((group) => group.kinds.length > 0);
}

/** Releases newest first. */
export function sortedReleases(releases: Release[] = CHANGELOG): Release[] {
	return releases.toSorted((a, b) => b.date.localeCompare(a.date));
}
