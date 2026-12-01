/** Features and fixes shipped, grouped by release date and kind (added/fixed). */

export type ChangeKind = 'added' | 'fixed';

export interface Change {
	kind: ChangeKind;
	text: string;
}

export interface Release {
	date: string;
	changes: Change[];
}

export const CHANGELOG: Release[] = [
	{
		date: '2026-12-01',
		changes: [
			{
				kind: 'added',
				text: 'fwd: a URL shortener for Pro, Max, editors and admins, with click statistics and link management in the browser and Militärbot.'
			},
			{
				kind: 'added',
				text: 'One backend gateway serves the data API, viz-rs and fwd behind a single URL.'
			},
			{
				kind: 'added',
				text: 'Rust services can be tested against a separate TEST_DATABASE_URL selected with MN_ENV=test.'
			},
			{
				kind: 'added',
				text: 'tartar-rs and fwd-rs joined the Rust workspace; both source repos are archived.'
			},
			{
				kind: 'fixed',
				text: 'All backend calls now go through one client with centralised, one-per-error logging.'
			}
		]
	},
	{
		date: '2026-11-30',
		changes: [
			{
				kind: 'fixed',
				text: 'Viz, Newsmix and the other apps no longer send signed-in users to the login page.'
			},
			{
				kind: 'fixed',
				text: 'One site login now covers every app; Newsmix no longer keeps its own session.'
			},
			{
				kind: 'added',
				text: 'All services now build from one Rust workspace with shared structured logging.'
			},
			{
				kind: 'fixed',
				text: 'Newsmix search and other tools use the shared site session without a second login.'
			},
			{
				kind: 'fixed',
				text: 'Health page explains missing configuration instead of showing blank metrics.'
			},
			{
				kind: 'added',
				text: 'Public channel stats with reach, ERR and ERR24.'
			},
			{
				kind: 'added',
				text: 'Related and similar channels with animated citation flows.'
			},
			{
				kind: 'added',
				text: 'Submissions moved onto the root page, with edit and delete actions.'
			},
			{
				kind: 'fixed',
				text: 'Shared site login now signs into Newsmix; the separate login page is gone.'
			},
			{
				kind: 'fixed',
				text: 'Channel list no longer fails with a 500 when the data API is unavailable.'
			},
			{
				kind: 'added',
				text: 'Admin and editor roles live in the database for both Google and Telegram.'
			},
			{
				kind: 'added',
				text: 'Invites can carry a username, shown in the greeting and OG tags.'
			},
			{
				kind: 'fixed',
				text: 'Admin login no longer depends on a Telegram ID list or the role API.'
			},
			{
				kind: 'added',
				text: 'Column, heatmap, step and pie chart types, plus a chart-type switch.'
			},
			{
				kind: 'fixed',
				text: 'Automatic axis titles and the watermark gear no longer clutter the chart.'
			},
			{
				kind: 'added',
				text: 'Desktop controls moved from a floating menu into a left panel.'
			},
			{
				kind: 'added',
				text: 'A redesigned About page, footer and tool-focused home page.'
			},
			{
				kind: 'added',
				text: 'Installable PWA with offline caching and install hints for signed-in users.'
			},
			{
				kind: 'added',
				text: 'Complete Open Graph and Twitter tags on every page.'
			},
			{
				kind: 'added',
				text: 'Plan limits explained, with links to the handbook in the footer.'
			},
			{
				kind: 'fixed',
				text: 'Proper section sign, ampersand and at sign in the BlackedOut typeface.'
			},
			{
				kind: 'fixed',
				text: 'Removed unused hero branding from the search page.'
			}
		]
	},
	{
		date: '2026-11-27',
		changes: [
			{
				kind: 'fixed',
				text: 'Telegram WebView forces layout rendering before the page finishes loading.'
			},
			{
				kind: 'fixed',
				text: 'SSR hydration triggers a forced-layout preview before the content is fully rendered, causing a short unstyled display.'
			},
			{
				kind: 'added',
				text: 'Newsmix data-API client now uses API_BASE_URL directly, so hosted deploys never hit an unreachable local Postgres.'
			},
			{
				kind: 'fixed',
				text: 'Removed jump-to-top button, home/back links, logout in Newsmix/viz, and the daily-usage progress bar for unlimited plans.'
			},
			{
				kind: 'added',
				text: 'Viz collections endpoint /api/collections proxied via a same-origin backend fetch.'
			},
			{
				kind: 'fixed',
				text: 'Replaced per-entry scope labels with sub-headlines and bullet lists in the changelog.'
			}
		]
	},
	{
		date: '2026-11-28',
		changes: [
			{
				kind: 'added',
				text: 'Settings for appearance and language.'
			},
			{
				kind: 'added',
				text: 'Legal pages for imprint, privacy, terms and withdrawal.'
			},
			{
				kind: 'added',
				text: 'Telegram WebApp themes and a compact layout inside Telegram.'
			},
			{
				kind: 'added',
				text: 'Bilingual handbook for the posting, community and suggestion bots.'
			}
		]
	}
];

/** Group the changes of one release by kind (added/fixed), preserving order. */
export function changesByKind(release: Release): { kind: ChangeKind; changes: Change[] }[] {
	const groups = new Map<ChangeKind, Change[]>();
	for (const change of release.changes) {
		const list = groups.get(change.kind) ?? [];
		list.push(change);
		groups.set(change.kind, list);
	}
	// Always return Added first, then Fixed
	const order: ChangeKind[] = ['added', 'fixed'];
	return order.filter((k) => groups.has(k)).map((kind) => ({ kind, changes: groups.get(kind)! }));
}
