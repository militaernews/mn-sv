import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { MAX_QUERY_CHARS, searchFormSchema } from '#lib/viz/schema';
import { message, superValidate } from 'sveltekit-superforms/server';

import { valibot } from 'sveltekit-superforms/adapters';
import type { SearchHit } from '#lib/viz/SearchHit';
import type { CollectionInfo } from '#lib/viz/CollectionInfo';
import { backendFetch } from '#lib/server/core/backend.js';
import { errorMessage, filterByDate, textQuery } from '#lib/viz/search';
import { logError } from '#lib/server/core/errorLog.js';
import { cached } from '#lib/server/core/cache.js';
import { hitsWithChannels, channelDirectory, hitChannelIds } from '#lib/server/viz/channelNames.js';

export const load: PageServerLoad = async () => {
	const form = await superValidate(valibot(searchFormSchema));

	// The legacy selector still expects at least the memes collection.
	let collections: CollectionInfo[] = [{ name: 'memes', count: 0 }];
	try {
		collections = await cached('viz:collections', { ttlMs: 600_000, swr: true }, async () => {
			const response = await backendFetch('/api/collections', {
				signal: AbortSignal.timeout(5_000)
			});
			if (!response.ok) throw new Error(`viz /api/collections: ${response.status}`);
			return (await response.json()) as CollectionInfo[];
		});
	} catch (error) {
		logError('viz page: collections', error);
	}

	return { form, collections, searchResults: [] };
};

/** Empty string when no collection is selected, so it drops out of the query string. */
function collectionQuery(collection: string | undefined): string {
	return collection ? `?collection=${encodeURIComponent(collection)}` : '';
}

// Fallback for form posts without JavaScript; the page normally searches via
// the /api/search/* proxy routes instead.
export const actions = {
	default: async ({ request, getClientAddress }) => {
		const form = await superValidate(request, valibot(searchFormSchema));

		if (!form.valid) {
			return fail(400, { form });
		}

		try {
			let response: Response;

			if (form.data.searchType === 'tags') {
				const q = textQuery(form.data.tags ?? []);
				if (!q) {
					return fail(400, { error: 'No tags provided for tag search' });
				}
				if (q.length > MAX_QUERY_CHARS) {
					return fail(400, {
						error: `Tags must be at most ${MAX_QUERY_CHARS} characters in total`
					});
				}

				response = await backendFetch(
					`/api/search/text${collectionQuery(form.data.collection)}`,
					{
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify({ q })
					},
					getClientAddress()
				);
			} else {
				const upload = form.data.image;
				if (!upload) {
					return fail(400, { error: 'No image provided for image search' });
				}

				const body = new FormData();
				body.append('file', upload);
				response = await backendFetch(
					`/api/search/image${collectionQuery(form.data.collection)}`,
					{ method: 'POST', body },
					getClientAddress()
				);
			}

			if (!response.ok) {
				return fail(response.status === 429 ? 429 : 400, {
					error: `Failed to search: ${await errorMessage(response)}`
				});
			}

			const hits = (await response.json()) as SearchHit[];
			const directory = await channelDirectory(hitChannelIds(hits));
			const searchResults = filterByDate(
				hitsWithChannels(hits, directory),
				form.data.startDate,
				form.data.endDate
			);

			return message(form, {
				success: true,
				searchResults,
				searchParams: {
					searchType: form.data.searchType,
					imageFileName: form.data.image?.name || '',
					tags: form.data.tags,
					startDate: form.data.startDate || '',
					endDate: form.data.endDate || '',
					collection: form.data.collection
				}
			});
		} catch (error) {
			logError('Search error', error);
			return fail(500, { error: 'Failed to perform search' });
		}
	}
} satisfies Actions;
