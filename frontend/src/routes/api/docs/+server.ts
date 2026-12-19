import { json } from '@sveltejs/kit';
import { DOCS } from '#lib/docs.js';

// The docs list is fixed per deploy, so this answers as a static asset.
export const prerender = true;

/** The docs pages' metadata for the command palette: titles and summaries
 * without bundling every markdown page into the browser. */
export function GET({ setHeaders }) {
	setHeaders({ 'cache-control': 'public, max-age=3600' });
	return json(DOCS);
}
