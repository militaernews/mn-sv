/** Turns the technical reason of a failed section into what it means and what helps.
 *  Pure and testable; the page picks the sentences. */

export type FailureCause =
	/** The site does not know where the backend is. */
	| 'address'
	/** The backend refused the site's key. */
	| 'refused'
	/** The backend answers, but not to this request: usually an older version. */
	| 'missing'
	/** Too many requests in a short time. */
	| 'busy'
	/** The backend ran into an error of its own. */
	| 'broken'
	/** Nobody answered in time. */
	| 'silent'
	| 'unknown';

export function failureCause(reason: string): FailureCause {
	if (/API_BASE_URL/.test(reason)) return 'address';
	const status = Number(reason.match(/HTTP (\d{3})\b/)?.[1]);
	if (status === 401 || status === 403) return 'refused';
	if (status === 404 || status === 405) return 'missing';
	if (status === 429) return 'busy';
	if (status >= 500) return 'broken';
	if (/no answer|timed out|timeout|fetch failed|ECONN|ENOTFOUND/i.test(reason)) return 'silent';
	return 'unknown';
}
