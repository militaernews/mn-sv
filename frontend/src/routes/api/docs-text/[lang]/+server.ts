import { error, json } from '@sveltejs/kit';
import { docParts } from '#lib/server/content/docs.js';

// The guides are fixed per deploy, so this answers as a static file.
export const prerender = true;
export const entries = () => [{ lang: 'en' }, { lang: 'de' }];

/** The text of every guide, cut at its headings, for the search inside the guides. */
export function GET({ params, setHeaders }) {
	const { lang } = params;
	if (lang !== 'en' && lang !== 'de') error(404);
	setHeaders({ 'cache-control': 'public, max-age=3600' });
	return json(docParts(lang));
}
