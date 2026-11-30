/** Features and fixes shipped, grouped by release date and scope. */

export type ChangeKind = 'added' | 'fixed';

export interface Change {
	scope: string;
	kind: ChangeKind;
	text: string;
}

export interface Release {
	date: string;
	changes: Change[];
}

export const CHANGELOG: Release[] = [
	{
		date: '2026-11-30',
		changes: [
			{
				scope: 'site',
				kind: 'fixed',
				text: 'Viz, Newsmix and the other apps no longer send signed-in users to the login page.'
			},
			{
				scope: 'auth',
				kind: 'fixed',
				text: 'One site login now covers every app; Newsmix no longer keeps its own session.'
			},
			{
				scope: 'backend',
				kind: 'added',
				text: 'All services now build from one Rust workspace with shared structured logging.'
			},
			{
				scope: 'auth',
				kind: 'fixed',
				text: 'Newsmix search and other tools use the shared site session without a second login.'
			},
			{
				scope: 'admin',
				kind: 'fixed',
				text: 'Health page explains missing configuration instead of showing blank metrics.'
			},
			{ scope: 'newsmix', kind: 'added', text: 'Public channel stats with reach, ERR and ERR24.' },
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
				scope: 'auth',
				kind: 'added',
				text: 'Admin and editor roles live in the database for both Google and Telegram.'
			},
			{
				scope: 'auth',
				kind: 'added',
				text: 'Invites can carry a username, shown in the greeting and OG tags.'
			},
			{
				scope: 'auth',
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
				scope: 'site',
				kind: 'added',
				text: 'A redesigned About page, footer and tool-focused home page.'
			},
			{
				scope: 'site',
				kind: 'added',
				text: 'Installable PWA with offline caching and install hints for signed-in users.'
			},
			{
				scope: 'site',
				kind: 'added',
				text: 'Complete Open Graph and Twitter tags on every page.'
			},
			{
				scope: 'docs',
				kind: 'added',
				text: 'Plan limits explained, with links to the handbook in the footer.'
			},
			{
				scope: 'font',
				kind: 'fixed',
				text: 'Proper section sign, ampersand and at sign in the BlackedOut typeface.'
			},
			{
				scope: 'viz',
				kind: 'fixed',
				text: 'Removed unused hero branding from the search page.'
			}
		]
	},
	{
		date: '2026-11-28',
		changes: [
			{ scope: 'site', kind: 'added', text: 'Settings for appearance and language.' },
			{
				scope: 'site',
				kind: 'added',
				text: 'Legal pages for imprint, privacy, terms and withdrawal.'
			},
			{
				scope: 'site',
				kind: 'added',
				text: 'Telegram WebApp themes and a compact layout inside Telegram.'
			},
			{
				scope: 'docs',
				kind: 'added',
				text: 'Bilingual handbook for the posting, community and suggestion bots.'
			}
		]
	}
];

/** Group the changes of one release by scope, preserving first appearance. */
export function changesByScope(release: Release): { scope: string; changes: Change[] }[] {
	const groups = new Map<string, Change[]>();
	for (const change of release.changes) {
		const list = groups.get(change.scope) ?? [];
		list.push(change);
		groups.set(change.scope, list);
	}
	return [...groups].map(([scope, changes]) => ({ scope, changes }));
}
