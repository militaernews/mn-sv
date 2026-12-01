import { error, isHttpError } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { listFiles } from '#lib/server/newsmix/newsmixApi';
import { getSignedDownloadUrl } from '#lib/server/newsmix/backblaze';
import { logError } from '#lib/server/core/errorLog.js';

/** Redirect to a signed download URL for a stored channel avatar. */
export const GET: RequestHandler = async ({ params }) => {
	const { key } = params;
	if (!key) error(400, 'File key is required');

	try {
		const fileRecord = (await listFiles({ key }))[0];
		if (!fileRecord) error(404, 'File not found');

		// The signed URL is valid for 7 days; cache the redirect for one so a
		// cached response never points at an expired URL.
		const signedUrl = await getSignedDownloadUrl(fileRecord.key);
		return new Response(null, {
			status: 302,
			headers: { location: signedUrl, 'cache-control': 'private, max-age=86400' }
		});
	} catch (err) {
		if (isHttpError(err)) throw err;
		logError('newsmix avatar', err, { detail: { key } });
		error(502, 'Avatar storage unavailable');
	}
};
