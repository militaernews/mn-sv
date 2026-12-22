/** Calls the litfass manager through this site's `/api/litfass`, as the signed-in user. */
import { taskOf, toPayload, type Draft } from './adForm.js';

export class LitfassError extends Error {
	constructor(
		message: string,
		readonly status: number
	) {
		super(message);
	}
}

export async function call<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
	const response = await fetch('/api/litfass', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ action, ...payload })
	});
	let data: Record<string, unknown>;
	try {
		data = await response.json();
	} catch {
		throw new LitfassError(`Server returned ${response.status}`, response.status);
	}
	if (!response.ok || data.ok !== true)
		throw new LitfassError(
			String(data.error ?? `Server returned ${response.status}`),
			response.status
		);
	return data as T;
}

/**
 * Saves a draft: over the advert `saved`, or as a new one without it. The join task goes in a
 * request of its own and only when it changed, so a server that cannot store the task still
 * saves everything else. `taskSaved` says whether it did.
 */
export async function saveAd(
	draft: Draft,
	saved?: { id: string; task: string | null }
): Promise<{ id: string; taskSaved: boolean }> {
	const id = saved?.id ?? (await call<{ id: string }>('create_ad', toPayload(draft))).id;
	if (saved) await call('update_ad', toPayload(draft, id));
	const taskChat = taskOf(draft);
	if (taskChat === (saved?.task ?? null)) return { id, taskSaved: true };
	const taskSaved = await call('update_ad', { id, taskChat }).then(
		() => true,
		() => false
	);
	return { id, taskSaved };
}

/** Error codes from `/api/litfass` that have their own message; others are shown as sent. */
const KNOWN: Record<string, string> = {
	unauthorized: 'errSignedOut',
	telegram_required: 'errTelegram',
	api_not_configured: 'errNotConfigured',
	litfass_unreachable: 'errUnreachable',
	forbidden: 'errForbidden',
	'not found': 'adNotFound',
	'not enough Stars': 'errStars'
};

/** A readable message for a failed call, translated with `t` when the code is known. */
export function problem(cause: unknown, t: (key: string) => string): string {
	// `fetch` itself only fails when there is no connection.
	if (!(cause instanceof LitfassError)) return t('errOffline');
	if (KNOWN[cause.message]) return t(KNOWN[cause.message]);
	return cause.status >= 500 ? t('errServer') : cause.message;
}
