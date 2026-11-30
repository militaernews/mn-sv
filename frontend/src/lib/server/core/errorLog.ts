/** Centralised error logging: one structured entry per error, per request.
 *
 * Inspired by psyops-sv's ErrorLogger: a single place records the error type,
 * message and context instead of scattered, duplicated console.error calls.
 * Every request carries an id (set in hooks.server.ts), so repeated reports of
 * the same failure within one request are collapsed into one log entry.
 */

type Detail = Record<string, unknown>;
interface Reported {
	context: string;
	error: string;
	status?: number;
}

const seen = new Map<string, Reported>();
const MAX_SEEN = 500;

function key(requestId: string, context: string, error: string): string {
	return `${requestId}|${context}|${error}`;
}

/** Log an error once (per request id, context and message). Returns its request id. */
export function logError(
	context: string,
	error: unknown,
	options: { requestId?: string; status?: number; detail?: Detail } = {}
): string {
	const requestId = options.requestId ?? 'site';
	const message = error instanceof Error ? error.message : String(error);
	const dedupe = key(requestId, context, message);
	if (seen.has(dedupe)) return requestId;
	if (seen.size >= MAX_SEEN) seen.delete(seen.keys().next().value!);
	seen.set(dedupe, { context, error: message, status: options.status });

	const entry = {
		level: 'error',
		service: 'mn-sv',
		requestId,
		context,
		errorType: error instanceof Error ? error.name : 'Error',
		message,
		...(options.status ? { status: options.status } : {}),
		...(options.detail ? { detail: options.detail } : {}),
		at: new Date().toISOString()
	};
	console.error(JSON.stringify(entry));
	return requestId;
}

/** Backend errors already know their method, path and status. */
export function logBackendError(context: string, error: unknown, requestId?: string): string {
	const status =
		error instanceof Error
			? Number(error.message.match(/: (\d{3})$/)?.[1]) || undefined
			: undefined;
	return logError(context, error, { requestId, status });
}
