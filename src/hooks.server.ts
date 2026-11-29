import { randomUUID } from 'node:crypto';
import { redirect } from '@sveltejs/kit';
import { readAccess } from '#lib/server/access.js';

const PROTECTED = ['/geo', '/viz', '/charts', '/newsmix'];

export const handle = async ({
	event,
	resolve
}: {
	event: { url: URL; cookies: any; request?: Request };
	resolve: (event: any) => Promise<Response>;
}) => {
	const path = event.url.pathname;
	if (path.includes('/api/')) return resolve(event);
	if (PROTECTED.some((base) => path === base || path.startsWith(`${base}/`))) {
		if (!readAccess(event.cookies)) {
			const next = encodeURIComponent(path);
			redirect(302, `/login?next=${next}`);
		}
	}
	return resolve(event);
};

/** Log every error with a short id that the error page can show to users. */
export const handleError = ({ error, event, kind }: any) => {
	const id = randomUUID().slice(0, 8);
	const details =
		error instanceof Error ? { message: error.message, stack: error.stack } : { error };
	console.error(
		`[error] id=${id} kind=${kind ?? 'unknown'} status=${details.error?.status ?? error?.status ?? 500} ` +
			`method=${event?.request?.method ?? '-'} path=${event?.url?.pathname ?? '-'}`,
		details
	);
	return { message: `Something went wrong (ref ${id}).` };
};
