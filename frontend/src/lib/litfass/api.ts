/** Calls the litfass manager through this site's `/api/litfass`, as the signed-in user. */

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

/** Error codes from `/api/litfass` that have their own message; others are shown as sent. */
const KNOWN: Record<string, string> = {
	unauthorized: 'errSignedOut',
	telegram_required: 'errTelegram',
	api_not_configured: 'errNotConfigured',
	litfass_unreachable: 'errUnreachable',
	forbidden: 'errForbidden'
};

/** A readable message for a failed call, translated with `t` when the code is known. */
export function problem(cause: unknown, t: (key: string) => string): string {
	if (cause instanceof LitfassError)
		return KNOWN[cause.message] ? t(KNOWN[cause.message]) : cause.message;
	return cause instanceof Error ? cause.message : String(cause);
}
