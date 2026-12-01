/**
 * Features and fixes shipped. Each release (date) is shown grouped by scope
 * (general, an app, the bots or the backend), then by kind (new/fixed).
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
	'bots',
	'backend'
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
		date: '2026-12-01',
		changes: [
			{
				scope: 'general',
				kind: 'added',
				text: 'The about page shows live subscriber counts for every channel, refreshed from Telegram every 30 minutes.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Compact footer with only the links that matter, and no more fonts loaded from Google.'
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
				text: 'A tidier footer with the tools, About and Handbook, and the legal links in their own columns.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Slow backend reads are cached and keep serving the last good result during an outage.'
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
				scope: 'general',
				kind: 'fixed',
				text: 'viz, geo, chart and Newsmix are plain pages of the site instead of embedded app copies; the site reads all data through the backend API.'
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
				text: 'fwd: a URL shortener for Pro, Max, editors and admins, with click statistics and link management in the browser and Militärbot.'
			},
			{
				scope: 'backend',
				kind: 'added',
				text: 'One backend gateway serves the data API, viz-rs and fwd behind a single URL.'
			},
			{
				scope: 'backend',
				kind: 'added',
				text: 'Rust services can be tested against a separate TEST_DATABASE_URL selected with MN_ENV=test.'
			},
			{
				scope: 'backend',
				kind: 'added',
				text: 'tartar-rs and fwd-rs joined the Rust workspace; both source repos are archived.'
			},
			{
				scope: 'newsmix',
				kind: 'fixed',
				text: 'Looking up users by Telegram ID, files by ID and deleting pending submissions work again.'
			},
			{
				scope: 'backend',
				kind: 'fixed',
				text: 'The data API now uses sqlx with column-typed parameters instead of tokio-postgres.'
			},
			{
				scope: 'backend',
				kind: 'fixed',
				text: 'All backend calls now go through one client with centralised, one-per-error logging.'
			},
			{
				scope: 'backend',
				kind: 'fixed',
				text: 'Backend services log one line per request with status and duration, stream large uploads and downloads, and finish open requests before restarting.'
			},
			{
				scope: 'backend',
				kind: 'fixed',
				text: 'Reported tartar accounts are kept across restarts, and new reports are saved again.'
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
				scope: 'backend',
				kind: 'added',
				text: 'All services now build from one Rust workspace with shared structured logging.'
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
				text: 'Channel list no longer fails with a 500 when the data API is unavailable.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Admin and editor roles live in the database for both Google and Telegram.'
			},
			{
				scope: 'general',
				kind: 'added',
				text: 'Invites can carry a username, shown in the greeting and OG tags.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Admin login no longer depends on a Telegram ID list or the role API.'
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
				text: 'Telegram WebView forces layout rendering before the page finishes loading.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'SSR hydration triggers a forced-layout preview before the content is fully rendered, causing a short unstyled display.'
			},
			{
				scope: 'newsmix',
				kind: 'added',
				text: 'Newsmix data-API client now uses API_BASE_URL directly, so hosted deploys never hit an unreachable local Postgres.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Removed jump-to-top button, home/back links, logout in Newsmix/viz, and the daily-usage progress bar for unlimited plans.'
			},
			{
				scope: 'viz',
				kind: 'added',
				text: 'Viz collections endpoint /api/collections proxied via a same-origin backend fetch.'
			},
			{
				scope: 'general',
				kind: 'fixed',
				text: 'Replaced per-entry scope labels with sub-headlines and bullet lists in the changelog.'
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
