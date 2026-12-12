import type { PageServerLoad } from './$types';
import { overview } from '#lib/server/newsmix/newsmixApi.js';
import { logError } from '#lib/server/core/errorLog.js';

/** The command-center feed: everything Newsmix collects, in one view. */
export const load: PageServerLoad = async () => {
	const figures = await overview().catch((cause) => {
		logError('feed page: overview', cause);
		return null;
	});
	return { overview: figures };
};
