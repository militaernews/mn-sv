/**
 * Features and fixes shipped. Each release (date) is shown grouped by scope
 * (general, an app or the bots), then by kind (new/fixed). Entries describe
 * what users notice; internal changes (services, refactors, tooling) stay out.
 */

export type ChangeKind = 'added' | 'fixed';

/** Display order of the scopes on the changelog page. */
export const SCOPES = ['general', 'newsmix', 'viz', 'chart', 'geo', 'fwd', 'bots'] as const;

export type ChangeScope = (typeof SCOPES)[number];

const KINDS: ChangeKind[] = ['added', 'fixed'];

export interface Change {
	scope: ChangeScope;
	kind: ChangeKind;
	text: string;
}

export interface Release {
	date: string;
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
		date: '2026-12-07',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Images in the docs open in a full-screen view; click beside the picture or press Escape to close.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Search results in the tools and docs lists highlight the words you typed.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Doc pages show how far you have read in a ring beside the table of contents.'
			}
		]
	},
	{
		date: '2026-12-06',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'A slim progress bar at the top of the screen shows while the next page loads.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Doc pages can be copied as Markdown, ready to paste into notes or another editor.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'You can star a doc right from its page, not just from the docs list.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Press Enter in the tools or docs search to open the top result.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The home page now shows quick stats, and recent history can be cleared from home and docs.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'You can now save favorite docs and see your favorite tools on the home page.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The home and docs pages now surface recently used tools and recently viewed guides.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Added a random tool button on home and direct copy links for changelog releases.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The tools page can now be sorted A–Z and the changelog can be filtered and expanded.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'You can now star favorite tools and quickly filter to them on the tools page.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The home page now shows recently used tools so you can jump back in faster.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'A quick search palette (Ctrl+K) now lets you jump to tools and docs.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Pricing and about pages got copy-link actions and a faster channel search shortcut.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Doc headings now have quick copy-link buttons for easy sharing.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Doc pages now show an estimated reading time and section count.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Docs filters can now be cleared quickly, and filtered docs links can be copied.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The docs page now has section filters for faster browsing.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The tools page now has a clear-filters button when a filter is active.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The home page more-tools section can now be expanded in place.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The about page channel search now has a quick clear control.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The about page now has a channel search to quickly filter channels.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The about page now has a copy-link button for easy sharing.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The home page now shows the latest updates as a quick list.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The docs page now has a random guide button for quick discovery.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Search fields on docs and tools pages now show a keyboard shortcut hint.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Press / on docs and tools pages to jump straight to search.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Docs search results now have a copy-link button for easy sharing.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Filtered tools views now have a copy-link button for easy sharing.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Decorative emojis were replaced with consistent icons across the site.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Docs search now stays in the URL so you can share filtered results.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Tools search and category filters now stay in the URL so you can share filtered views.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The changelog page now has a copy-link button for easy sharing.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The tools page now has a random tool button and clearer search controls.'
			},
			{
				scope: 'fwd',
				kind: 'added',
				text: 'Recent fwd link clicks now show a masked visitor address for better tracking.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The tools page now has a search field to quickly filter tools, bots, and games.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The docs page now has a search field to quickly filter guides.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'A “What’s new” card on the home page links to the latest updates.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'A copy-link button on documentation pages makes sharing easier.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The brand, licenses, and profile pages feel more lively with scroll reveals and hover feedback.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Social cards on the about page lift subtly when you hover them.'
			}
		]
	},
	{
		date: '2026-12-04',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Home page buttons gently follow your pointer with springy motion.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Project cards show a soft spotlight that follows your pointer as you hover them.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Key numbers on the about page count up when they come into view.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'More pages ease into view as you scroll, with subtle hover and press feedback throughout the site.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'The app install hint now appears for everyone and the app works better when installed.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Pages load their interactive features more reliably on first visit.'
			}
		]
	},
	{
		date: '2026-12-03',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Pages now ease in with smooth scroll-reveal animations, and moving between pages fades softly instead of jumping.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Project cards on the home and tools pages react to your pointer with a gentle spring tilt.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The mobile menu and the tools dropdown open and close with smooth animations.'
			}
		]
	},
	{
		date: '2026-12-02',
		changes: [
			{
				scope: 'viz',
				kind: 'fixed',
				text: 'The media search no longer shows an error page when a search returned the same picture twice'
			},
			{
				scope: 'viz',
				kind: 'fixed',
				text: 'The media search opens again when tags from your last search are remembered'
			},
			{
				scope: 'viz',
				kind: 'fixed',
				text: 'Media search results from public channels such as @NYX_Memes show the channel name and link to the public post instead of a private channel'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'The engagement section is simpler: pick ERR, ER or ERR24 by tapping its figure, and one timespan switch (7 days, 30 days, 90 days or a year) sets both the figures and the chart.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Charts turn green when a value grew from the first to the last day shown and red when it fell. Chart dates read like 21 DEC, with the year added when a chart spans two years.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Newsmix, viz, geo, chart, fwd, socmed, litfass, Tartaros and PTB kit use matching round radar icons now, sharp at any size. The brand page offers all of them as logos and social cards.'
			},
			{
				scope: 'viz',
				kind: 'added',
				text: 'The media search can now also search the photos and videos posted in Newsmix channels: pick the newsmix collection. Memes stay the default.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The docs show each tool’s own logo and colour the code examples. The tool pages for litfass, fwd and socmed start straight with the tool, without the big title box.'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'How reliability, engagement and the network are measured is now explained in the Newsmix docs, linked from the figures.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The MCP server lets your AI assistant search Newsmix channels and read their reliability and engagement figures, list, count and create your fwd short links, and read your litfass adverts and their statistics.'
			},
			{
				scope: 'fwd',
				kind: 'added',
				text: 'Short links you create through the MCP server show up in your fwd list.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The litfass advert manager shows views, clicks and CTR for each advert, lets you pause, resume and duplicate adverts, search, filter and sort them, and set a placement’s price per click right in the list.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Tool pages such as litfass, fwd and socmed no longer end with the site footer.'
			},
			{
				scope: 'viz',
				kind: 'fixed',
				text: 'Meme search works again; the search service had been rejecting the site’s requests.'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Very long channel names no longer stretch tables in the statistics and network views.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Editor invite links show the right expiry date and can be used again; they had been treated as expired since 1970.'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Channel pages show when a channel started and, for private channels, an invite link taken from the channel’s own posts with the date it was last checked. The audience of our own channels shows their logos and links to them.'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Channels have a category such as News, Milblog, OSINT or Government, and official accounts like ministries or armed forces carry an “Official” badge. Channel pages also show the languages and topics of recent posts and an automated factuality rating, clearly marked as automated and kept apart from the editors’ rating.'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Every channel is now listed under a name in Latin letters, with the original title shown on its page. A channel can be filed under several countries, and the statistics, filters and network count it for each of them.'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'The channel network groups channels that often forward or mention each other into coloured communities of bubbles with avatars. Tap a bubble to see whom it cites and who cites it, split into forwards and mentions, hide weak links, or browse the communities as a list. Often cited channels outside the Newsmix feeds are shown too, clearly marked.'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Channel pages show how engaged a channel’s audience is: reach rate (ERR), reach after 24 hours (ERR24) and interaction rate (ER), each compared with the previous week or month, with a chart by day, week or month. The stats page ranks the sources by engagement.'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Newsmix fits phones better: channel pages, stats and the network show more at a glance with smaller headers, the network map sits higher and is larger, buttons are easier to tap, and wide tables and chart labels stay on screen. Channel names in lists, rankings and the network now link to the channel, or to Telegram for channels Newsmix does not follow.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'A new Tools page lists every tool, bot and game with what it does, filterable by kind. The home page now leads with Newsmix, picture search and live maps, and the footer links to the Tools page instead of listing every app.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'litfass also works with a Google sign-in. Buying Stars still goes through the Telegram bot.'
			}
		]
	},
	{
		date: '2026-12-01',
		changes: [
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'The Newsmix stats page now shows how big Newsmix is: tracked sources and their audience, posts collected and sent to each feed, what the sources posted over the last 30 days, the most active sources, covered regions and languages, our channels’ subscriber trends and often shared channels Newsmix does not follow yet.'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'A new channel network: see who forwards or mentions whom, clustered by region, sized by influence or activity, with search, zoom and a side panel listing a channel’s top links and similar channels. Works on phones too.'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Channel pages show a reliability section: an editorial score with a short reason, clearly marked as the editors’ assessment, next to measured signals such as how often a channel’s stories are confirmed by other sources and how much of it is its own content. The network can be coloured and filtered by it.'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'A clearer form for adding and editing channels: sections, a live preview, hints for missing fields, a save bar that stays in reach on phones, and a searchable list of every country as region.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The litfass advert wizard and editor show a live preview in English or German, colour styles to start from, and searchable pickers for layout, placements and categories.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Admins can open any user to see their account, role, usage, passes and recent activity.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'litfass is now part of the site: sign in with Telegram to create adverts, manage your placements and see their statistics under /litfass.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Your profile shows the Telegram account or email you signed in with, blurred until you tap it.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The about page shows subscriber counts for every Telegram channel and lists Instagram and X in their own sections.'
			},
			{
				scope: 'chart',
				kind: 'added',
				text: 'The watermark can sit in several corners at once; by default bottom left and top right.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Gift links work when you are signed out: they take you to the login and redeem the code afterwards.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Error pages scroll again, and the footer takes less room on phones.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'A redesigned sign-in page that explains what an account gives you and links the terms, privacy policy and withdrawal notice you accept by using it.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The about page lists the X profiles as cards with a follow button.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'New docs: guides for every tool and bot grouped by topic, with a table of contents, previous and next links and copyable code. Old links still work.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The brand page is now an editor: preview logos, wordmarks and posters on light or dark backgrounds, adjust colours and sizes, and download single files or everything at once.'
			},
			{
				scope: 'chart',
				kind: 'added',
				text: 'Chart and Geo use the watermark chosen on the brand page.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'A redesigned admin area with an overview and separate pages for health, usage, access and gifts.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The social media toolkit has a tool finder: search all pages by tool, platform or what you have, and values you type fill every matching field.'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Newsmix redesign: channel cards, a section bar for channels, favourites, network and stats, instant search, filters by region and language you can share as a link, and more channels loading as you scroll.'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Saving a channel edit works again, new submissions appear on the pending page and avatars load from the browser cache.'
			},
			{
				scope: 'fwd',
				kind: 'added',
				text: 'Fwd loads links and statistics faster, accepts addresses without https:// and shows clicks for the last 14 days.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Images fade in over a soft shimmer while loading, and round logos are no longer drawn inside a square box.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'A clearer profile page without repeated information, and sign-in state and permissions update reliably across all pages.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Back links are gone; the header and your browser handle navigation. Docs moved from the header to the footer.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Maps is now called Geo and fwd is now Fwd.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'The about page shows subscriber counts for every channel, updated every hour.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Pages no longer flash unstyled on reload: the Telegram script only loads inside Telegram, so browsers keep their own colour scheme.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Faster navigation: app pages no longer wait for telemetry, the login page is static, and an open tab reloads cleanly after a new release instead of failing to load the next page.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'A tidier footer with the tools, About and Docs, and the legal links in their own columns; fonts are no longer loaded from Google.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Pages load faster and keep showing the last known data during an outage.'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Newsmix starts at the top of the page like the other tools, and favorites load again.'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Channel ratings, collector accounts and destinations are only sent to admins, not just hidden from other users.'
			},
			{
				scope: 'viz',
				kind: 'fixed',
				text: 'The search bar lines up with the site header and an empty search shows a hint.'
			},
			{
				scope: 'geo',
				kind: 'fixed',
				text: 'The info panel is labelled in English like the rest of the tool.'
			},
			{
				scope: 'fwd',
				kind: 'added',
				text: 'Fwd: a URL shortener for Pro, Max, editors and admins, with click statistics and link management in the browser and Militärbot.'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Looking up users by Telegram ID, files by ID and deleting pending submissions work again.'
			}
		]
	},
	{
		date: '2026-11-30',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Viz, Newsmix and the other apps no longer send signed-in users to the login page.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'One site login now covers every app; Newsmix no longer keeps its own session.'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Newsmix search and other tools use the shared site session without a second login.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Health page explains missing configuration instead of showing blank metrics.'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Public channel stats with reach, ERR and ERR24.'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Related and similar channels with animated citation flows.'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Submissions moved onto the root page, with edit and delete actions.'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Shared site login now signs into Newsmix; the separate login page is gone.'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'The channel list stays available during short outages.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Invites can carry a username, shown in the greeting and OG tags.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Admin sign-in works reliably.'
			},
			{
				scope: 'chart',
				kind: 'added',
				text: 'Column, heatmap, step and pie chart types, plus a chart-type switch.'
			},
			{
				scope: 'chart',
				kind: 'fixed',
				text: 'Automatic axis titles and the watermark gear no longer clutter the chart.'
			},
			{
				scope: 'geo',
				kind: 'added',
				text: 'Desktop controls moved from a floating menu into a left panel.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'A redesigned About page, footer and tool-focused home page.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Installable PWA with offline caching and install hints for signed-in users.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Complete Open Graph and Twitter tags on every page.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Plan limits explained, with links to the handbook in the footer.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Proper section sign, ampersand and at sign in the BlackedOut typeface.'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Removed unused hero branding from the search page.'
			}
		]
	},
	{
		date: '2026-11-27',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Pages inside Telegram no longer show a flash of unstyled content.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Pages no longer show a short unstyled preview while loading.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Removed jump-to-top button, home/back links, logout in Newsmix/viz, and the daily-usage progress bar for unlimited plans.'
			}
		]
	},
	{
		date: '2026-11-28',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Settings for appearance and language.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Legal pages for imprint, privacy, terms and withdrawal.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Telegram WebApp themes and a compact layout inside Telegram.'
			},
			{
				scope: 'bots',
				kind: 'added',
				text: 'Bilingual handbook for the posting, community and suggestion bots.'
			}
		]
	},
	{
		date: '2026-12-05',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Remove scroll progress bar and back-to-top button'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add copy link button to doc pages'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add whats new teaser to the home page'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add search filter to docs index'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add search filter to tools page'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Show masked visitor info in fwd recent clicks'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add search clear buttons and random tool action'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add copy link button to changelog page'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Sync tools filters to the URL'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Sync docs search to the URL'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Replace UI emojis with fluent-emoji icons'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add copy link button for filtered tools views'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add copy link button to docs search results'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add slash shortcut to focus search'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Show slash shortcut hint in search fields'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add random guide button to docs index'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Show latest updates in home teaser'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add copy link action to about page'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add channel search to about page'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add clear control to about channel search'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add show more toggle on home page'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add clear filters action to tools page'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Use goto for URL filter sync'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add section filters to docs index'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Show reading time on doc pages'
			}
		]
	},
	{
		date: '2026-11-29',
		changes: [
			{
				scope: 'viz',
				kind: 'fixed',
				text: 'Restore the collections migration in the backend'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Store usage and referrals in Postgres; merge duplicate env keys'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Move usage and referrals behind a server-side API'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Add error handling and correct the data API workdir'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add dedicated @MilitaerBot login bot'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Build the PTB application before adding handlers'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add admin /set_cmd to MilitaerBot'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Keep the bot token out of auth-bot logs'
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
				kind: 'added',
				text: 'Log session context and add Telegram error reports'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Integrate Newsmix as native SvelteKit routes'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Give the e2e server hook time to boot on runners'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add editor role, invite flow and admin telemetry'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Report tool usage to shared admin telemetry'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Replace SQL proxy with concrete data API endpoints'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add daily rolling-limit card with projection marker'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Gate Newsmix and add Telegram WebApp login'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Remove the Telegram WebApp button'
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
				kind: 'fixed',
				text: 'Keep signed-in free users on the app gate'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add gift codes and a ten-invite Pro reward'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Avoid payload name shadowing in Newsmix POST handler'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add shared footer with settings and legal links'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Normalize telemetry timestamps before aggregating'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Simplify to bot checkout and use the real Stars icon'
			},
			{
				scope: 'chart',
				kind: 'added',
				text: 'Rename charts to chart, add Area/Scatter and geo export'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Update lockfile for the chart workspace rename'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Tell the MilitärNews story with animated TGStat section'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Add related and similar channels with TGStat figures'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Redraw the BlackedOut section sign'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Grant roles equally by email or Telegram id'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Animate incoming and outgoing citation flows'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Issue roles at login and refresh stale sessions'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Redraw the BlackedOut ampersand'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Animate citation flows automatically'
			},
			{
				scope: 'chart',
				kind: 'fixed',
				text: 'Remove settings gear from chart branding'
			},
			{
				scope: 'chart',
				kind: 'added',
				text: 'Add column, heatmap and step chart modes'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Redo home and about pages with footer and SEO tags'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Add public channel stats page'
			},
			{
				scope: 'chart',
				kind: 'added',
				text: 'Add pie mode and switch chart types with a select'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add English-month date and time formatter'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add caching service worker and install hint'
			}
		]
	},
	{
		date: '2026-11-24',
		changes: [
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
				text: 'Statistics endpoints for placements and for admin dashboards'
			},
			{
				scope: 'bots',
				kind: 'added',
				text: 'German translation from res/strings, loaded with ptb-kit'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Brand: logos and social images in the radar look, from a small JSON config'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Overview of the MilitärNews tools for editors and customers'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Load daisyUI again so sheets, header and buttons get their surfaces; new radar icon'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Radar icons for Newsmix, viz and Tartaros'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Tartaros icon in the radar colours, a spammer tossed into the trash'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Brand: show the spammer dumped head first into the trash can'
			},
			{
				scope: 'bots',
				kind: 'added',
				text: "Handle commands and add an admin /set_cmd for the bot's profile and menu"
			},
			{
				scope: 'bots',
				kind: 'fixed',
				text: 'Compare admin ids as unsigned Telegram ids'
			}
		]
	},
	{
		date: '2026-11-12',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Route IT/cyber/AI posts to the IT is interesting topic channel'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add /chats command that makes each collector account dump all its chats'
			}
		]
	},
	{
		date: '2026-10-13',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Add collection selector to search UI'
			}
		]
	},
	{
		date: '2026-10-05',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: "Stop MyMemory 'auto' source error text from leaking into captions"
			}
		]
	},
	{
		date: '2026-10-01',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Add heartbeat watchdog to recover from silently wedged pyrogram clients'
			}
		]
	},
	{
		date: '2026-09-30',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Add container setup, RustFS compose stack and service tests'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Serve thumbnails from the api and import the legacy Qdrant collection'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Ignore rustfs.env'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Only allow image uploads'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Limit image uploads to 4 MB'
			}
		]
	},
	{
		date: '2026-09-29',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Switch to the viz-rs reverse search API'
			}
		]
	},
	{
		date: '2026-09-28',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Restructure into core/ingest/api workspace for Telegram reverse search'
			}
		]
	},
	{
		date: '2026-09-22',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Redesign search header, add image crop picker and result persistence'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add hero search state, fix panel theming, shrink crop uploads'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fix stale service worker deploys, add upload size error, kill hero flash'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fix broken history-image fetch, actively self-update the service worker'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Declare color-scheme explicitly to stop browser auto-dark rewriting'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Remove the fabricated Backup button'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Reinstate the Backup button using the real backup_msg_id field'
			},
			{
				scope: 'general',
				kind: 'added',
				text: "Return backup_msg_id, looked up from tg-nn's posts table"
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Force LF line endings for tracked text files'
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
				text: 'Redesign UI, hide backend behind server-side proxy, add Telegram Mini App support'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fix resnet34 weights never being mounted/loadable in the runtime container'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Rearrange search header: type/collection top-left, history top-right, date+search+button below'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Log the real cause behind AppError::Unknown instead of discarding it'
			},
			{
				scope: 'general',
				kind: 'added',
				text: "Don't fail the whole search when a result's channel isn't in sources"
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Widen date range field and fix filename truncation'
			}
		]
	},
	{
		date: '2026-09-15',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Preserve mediagroup grouping from collector to destination'
			}
		]
	},
	{
		date: '2026-09-13',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Repair broken translation fallback chain'
			}
		]
	},
	{
		date: '2026-09-11',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: "Don't post untranslated English text when all translators fail"
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add more LLM fallback models and a second Google Translate client'
			}
		]
	},
	{
		date: '2026-09-09',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Replace nonexistent Message.giveaway_result with giveaway_completed'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Upsert posts instead of plain insert to avoid pkey conflicts'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Represent pending posts with destination=NULL, not a fake channel'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Stop logging full environment (leaked DB password, API keys)'
			}
		]
	},
	{
		date: '2026-09-07',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Startup crashes in collector/processor (never actually ran)'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Report errors to the shared ptb-* Telegram log group'
			}
		]
	},
	{
		date: '2026-09-05',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: "Don't drop forwarded giveaways in collector"
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Cascade translation fallbacks instead of trusting Google blindly'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Exclude forwarded messages from collector'
			}
		]
	},
	{
		date: '2026-09-04',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Mobile menu now a bottom sheet, no more blur over the menu itself'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Consolidate to a single database'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Hide top toolbar on mobile, move its tools into the bottom sheet'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'More tg styling'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Wire up Sun button, drop Compass, add shadow-based time estimation'
			}
		]
	},
	{
		date: '2026-09-03',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: "Proxy ptb-suggest's newsmix data feed"
			},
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
			{
				scope: 'general',
				kind: 'added',
				text: "Split database into ptb_nn (sources/accounts/destinations/bloats) and mix-sv's own Neon DB (auth/moderation), add Telegram WebApp login"
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Revert: drop server-side /api/render, Puppeteer/Chromium not needed'
			}
		]
	},
	{
		date: '2026-04-29',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Add poll forwarding with source details to POLL_DESTINATION'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Forward polls via backup channel to POLL_DESTINATION'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Forward giveaways via backup channel to GIVEAWAY_DESTINATION'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Db pool fixes'
			}
		]
	},
	{
		date: '2026-03-28',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Added telegram login'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Telegram login with callback'
			},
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
			{
				scope: 'general',
				kind: 'added',
				text: 'Dependency fix'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Lock cock'
			}
		]
	},
	{
		date: '2026-03-15',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Enhance: Collector saves reply IDs, Processor supports MediaGroups, Replies and Extensions'
			}
		]
	},
	{
		date: '2026-03-11',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Integrate grouped maps from ptb-mn repository'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Correct marker positioning and add NASA EONET as free alternative'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Complete integration of all maps from ptb-mn repository'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Transform into professional OSINT geolocalization tool'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Replace invalid DaisyUI color classes (bg-base-900, bg-base-800, bg-base-700)'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Replace all DaisyUI base colors with Tailwind Slate palette'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Color change'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Icon fix'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Tofixed'
			}
		]
	},
	{
		date: '2026-03-10',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Add StreetView, Leaflet, Infrastructure Search, Ruler and Checked Location status'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Implement advanced Leaflet mapping, area measurement, and PNG export'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fix SSR issues in LeafletMap.svelte and add leaflet-geometryutil'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Replace direct Leaflet imports with Sveaflet to fix SSR window error'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: "Disable SSR to resolve 'window is not defined' error in Leaflet/Sveaflet"
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Use exact vite and svelte config from working doener-sv project'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Map visibility and initialization in LeafletMap.svelte'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Z-index, event handling and search markers'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add streetview places layer to assist with geolocating'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Synchronize map position across all views'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add marker import/export, nato symbols and full-size map'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Tile url syntax and refactor UI for max map space'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Increase plus menu z-index to 4000 for maximum visibility'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Enable google street view without api key via iframe embed'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Set map containers to lowest z-index layer'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Add marker placement and external data sources integration'
			}
		]
	},
	{
		date: '2026-03-04',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Add line charts'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Table for inputs'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Datatypes for table cells'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Using icons instead of emojis'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Making chart cleaner'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Editing table cells'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fixing cell editing'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'More fixes'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Ui simplifications'
			}
		]
	},
	{
		date: '2026-02-23',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fixing keys for loops'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Apply .gitattributes normalization (LF line endings)'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Keys for loops'
			}
		]
	},
	{
		date: '2026-01-16',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Llm based routing'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Performance improvements'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Additional logging'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Avoid cpation length errors'
			}
		]
	},
	{
		date: '2026-01-15',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Source extraction'
			}
		]
	},
	{
		date: '2025-12-03',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fixing file uploads'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Removing files if not needed anymore'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fix import'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Avatars for pending and submission'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Toggle favorite'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Sharing'
			}
		]
	},
	{
		date: '2025-12-02',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Adding bloats, loading public avatar'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Files upload for diting, fixing schemas to either go for invite or username'
			}
		]
	},
	{
		date: '2025-12-01',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Editing and submitting channels'
			}
		]
	},
	{
		date: '2025-11-24',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Adding meta pages'
			}
		]
	},
	{
		date: '2025-11-18',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Making it pwa'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Make this a pwa'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Using drizzle now'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'More tasteful ui'
			}
		]
	},
	{
		date: '2025-11-17',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: '/refresh'
			}
		]
	},
	{
		date: '2025-11-12',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Making it a pwa'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Trying better drag on mobile'
			}
		]
	},
	{
		date: '2025-11-10',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Adding db cache'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Adding pytube dependency'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Using locks for mssage processing'
			}
		]
	},
	{
		date: '2025-11-08',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'First commit'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Export works'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Cuatomizable legend colors'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'More padding to right'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Background fix'
			}
		]
	},
	{
		date: '2025-09-25',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Nicer ui'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Use db'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'PRETTIER'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Pretty'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fix height'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Heeight fix'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Search without debounce'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Meh select'
			}
		]
	},
	{
		date: '2025-09-24',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Trying'
			}
		]
	},
	{
		date: '2025-08-25',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'First commit'
			}
		]
	},
	{
		date: '2025-08-18',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Mobile nav'
			}
		]
	},
	{
		date: '2025-07-28',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Search works'
			}
		]
	},
	{
		date: '2025-07-27',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'FUCK SUPERFORMS'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Needs more fixing aaaaaaaaa'
			}
		]
	},
	{
		date: '2025-07-26',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Img as base64'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Initial'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Querying dates, tags'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Fiddle'
			}
		]
	},
	{
		date: '2025-07-25',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Random ui fun'
			}
		]
	},
	{
		date: '2025-07-19',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fix icons'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Saving state'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Needs refactor'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Fuc this'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Capture screen'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Export, but sadly without iframe'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Migrate to vercel'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Cookie banner'
			}
		]
	},
	{
		date: '2025-07-18',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'First commit'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Legend'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Playing'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Needs cleanup'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fixies'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Switching mapds'
			}
		]
	},
	{
		date: '2025-06-26',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Trying to figure out why it does not run'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fix db'
			}
		]
	},
	{
		date: '2025-06-25',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Migrate to asyncpg'
			}
		]
	},
	{
		date: '2025-06-12',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fixes?'
			}
		]
	},
	{
		date: '2025-06-09',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Migrating to podman'
			}
		]
	},
	{
		date: '2025-05-09',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Play with frontend podman'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Works locally now'
			}
		]
	},
	{
		date: '2025-05-08',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Fun with podman'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Trying frontend'
			}
		]
	},
	{
		date: '2025-05-02',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Fun with podman'
			}
		]
	},
	{
		date: '2025-05-01',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Fun with podman'
			}
		]
	},
	{
		date: '2025-02-17',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Trying to change form'
			}
		]
	},
	{
		date: '2025-02-16',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Adding frontend'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fixing frontend'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Trying to change form'
			}
		]
	},
	{
		date: '2025-02-15',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Adding frontend'
			}
		]
	},
	{
		date: '2025-02-14',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Extracting from tg'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Adding frontend'
			}
		]
	},
	{
		date: '2025-02-12',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Qdrant kinda works'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Qdrant works'
			}
		]
	},
	{
		date: '2025-02-11',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Resnet34'
			}
		]
	},
	{
		date: '2024-10-26',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Handling joining'
			}
		]
	},
	{
		date: '2024-08-26',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Handling abbreviations'
			}
		]
	},
	{
		date: '2024-07-05',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Handling is_spread'
			}
		]
	},
	{
		date: '2024-06-03',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Switching to pyrogram fork'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Simplifying db'
			}
		]
	},
	{
		date: '2024-06-02',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Trying to fix'
			}
		]
	},
	{
		date: '2024-05-30',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Trying to fix'
			}
		]
	},
	{
		date: '2023-04-18',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fix -- but somehow DB doesnt quite owkr anymore?'
			}
		]
	},
	{
		date: '2023-04-16',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Still not perfect, but should work now'
			}
		]
	},
	{
		date: '2023-04-14',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fixes, refactoring'
			}
		]
	},
	{
		date: '2023-04-10',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Initial'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Using secrets now'
			}
		]
	},
	{
		date: '2023-03-15',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Needs fix for emoji'
			}
		]
	},
	{
		date: '2023-03-09',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'More fixes'
			}
		]
	},
	{
		date: '2023-03-08',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Needs fix for emoji'
			}
		]
	},
	{
		date: '2023-03-01',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fixing a couple things'
			}
		]
	},
	{
		date: '2023-02-28',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Added destinations, improved multiaccounting'
			}
		]
	},
	{
		date: '2023-02-27',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fix crawl'
			}
		]
	},
	{
		date: '2023-02-26',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fix, militarnij crawl'
			}
		]
	},
	{
		date: '2023-02-21',
		changes: [
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Fix, trying militarnij crawl'
			}
		]
	},
	{
		date: '2022-07-25',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Users by id'
			}
		]
	},
	{
		date: '2022-07-22',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Removed webhook'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Cnnot bind - address already in use'
			}
		]
	},
	{
		date: '2022-07-21',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Webhook locally'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Server + bot work locally'
			}
		]
	},
	{
		date: '2022-07-11',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Should work now'
			}
		]
	},
	{
		date: '2022-07-10',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Base structure works'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Webhook not functional yet'
			}
		]
	},
	{
		date: '2022-07-09',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Tartaros-Telegram'
			}
		]
	},
	{
		date: '2022-07-06',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'Actix works'
			}
		]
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
	return [...releases].sort((a, b) => b.date.localeCompare(a.date));
}
