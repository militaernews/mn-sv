import { sortedReleases } from '#lib/changelog.js';
import { DOCS } from '#lib/docs.js';

/** Only the figures reach the browser; the docs and the changelog stay out of the home
 *  bundle. The page adds up the days since the reader's last visit itself. */
export const load = () => ({
	docCount: DOCS.length,
	releases: sortedReleases()
		.slice(0, 60)
		.map(({ date, changes }) => ({
			date,
			added: changes.filter((change) => change.kind === 'added').length,
			fixed: changes.filter((change) => change.kind === 'fixed').length
		}))
});
