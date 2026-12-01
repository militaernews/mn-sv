/** Centralised error logging: one structured entry per error, per request.
 *
 * Inspired by psyops-sv's ErrorLogger: a single place records the error type,
 * message, context and full detail instead of scattered console.error calls.
 * The current request id travels via AsyncLocalStorage, so a backend error
 * deep in a data client is logged with the same id as the page that caused it.
 */

import { AsyncLocalStorage } from 'node:async_hooks';

type Detail = Record<string, unknown>;
interface Reported {
	context: string;
	error: string;
	status?: number;
	detail?: Detail;
}

const storage = new AsyncLocalStorage<string>();
const seen = new Map<string, Reported>();
const MAX_SEEN = 500;

/** Run work with a request id that every nested logError call can read. */
export function withRequestId<T>(requestId: string, work: () => T): T {
	return storage.run(requestId, work);
}

export const currentRequestId = () => storage.getStore() ?? 'site';

function key(requestId: string, context: string, error: string, detail?: Detail): string {
	return `${requestId}|${context}|${error}|${detail ? JSON.stringify(detail) : ''}`;
}

/** Redact known secrets from anything we are about to log. */
export function redact(value: unknown): unknown {
	if (value && typeof value === 'object') {
		try {
			return JSON.parse(redact(JSON.stringify(value)) as string);
		} catch {
			return '[unserialisable]';
		}
	}
	if (typeof value !== 'string') return value;
	let text = value;
	for (const name of [
		'TELEGRAM_BOT_TOKEN',
		'BACKEND_API_KEY',
		'SESSION_SECRET',
		'GITHUB_TOKEN',
		'GOOGLE_CLIENT_SECRET',
		'VAPID_PRIVATE_KEY'
	]) {
		const secret = process.env[name];
		if (secret && secret.length > 3) text = text.split(secret).join('[redacted]');
	}
	return text
		.replace(/Bearer\s+[A-Za-z0-9._-]{8,}/gi, 'Bearer [redacted]')
		.replace(/\/bot\d+:[A-Za-z0-9_-]+/g, '/bot[redacted]');
}

/* Log levels. `LOG_LEVEL` (error, warn, info, debug) picks how much is written;
 * production defaults to `warn`, everything else to `info`. Disabled levels
 * cost one integer comparison: pass detail as a function and it is only
 * built when the level is on. Errors are always written. */
const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 } as const;
export type LogLevel = keyof typeof LEVELS;

function levelFromEnv(): number {
	const raw = (process.env.LOG_LEVEL ?? '').trim().toLowerCase();
	if (raw in LEVELS) return LEVELS[raw as LogLevel];
	return process.env.NODE_ENV === 'production' ? LEVELS.warn : LEVELS.info;
}

let threshold = levelFromEnv();

/** Override the level at runtime (tests); no argument re-reads `LOG_LEVEL`. */
export function setLogLevel(level?: LogLevel): void {
	threshold = level ? LEVELS[level] : levelFromEnv();
}

export const logEnabled = (level: LogLevel) => LEVELS[level] <= threshold;

/** Write one structured line at warn, info or debug level, if that level is on. */
export function log(
	level: Exclude<LogLevel, 'error'>,
	context: string,
	message: string,
	detail?: Detail | (() => Detail)
): void {
	if (LEVELS[level] > threshold) return;
	const data = typeof detail === 'function' ? detail() : detail;
	const entry = {
		level,
		service: 'mn-sv',
		requestId: currentRequestId(),
		context,
		message: redact(message),
		...(data ? { detail: redact(data) } : {}),
		at: new Date().toISOString()
	};
	(level === 'warn' ? console.warn : console.log)(JSON.stringify(entry));
}

/** Log an error once (per request id, context, message and detail). */
export function logError(
	context: string,
	error: unknown,
	options: { requestId?: string; status?: number; detail?: Detail } = {}
): string {
	const requestId = options.requestId ?? currentRequestId();
	const message = error instanceof Error ? error.message : String(error);
	const detail = options.detail ? (redact(options.detail) as Detail) : undefined;
	const dedupe = key(requestId, context, message, detail);
	if (seen.has(dedupe)) return requestId;
	if (seen.size >= MAX_SEEN) seen.delete(seen.keys().next().value!);
	seen.set(dedupe, { context, error: message, status: options.status, detail });

	const stack =
		error instanceof Error
			? error.stack
					?.split('\n')
					.slice(1, 6)
					.map((l) => redact(l.trim()) as string)
			: undefined;
	// fetch() hides the real reason (DNS, refused, timeout) in `cause`.
	const cause =
		error instanceof Error && error.cause
			? (redact(
					error.cause instanceof Error
						? `${error.cause.name}: ${error.cause.message}`
						: String(error.cause)
				) as string)
			: undefined;
	const entry = {
		level: 'error',
		service: 'mn-sv',
		requestId,
		context,
		errorType: error instanceof Error ? error.name : 'Error',
		message: redact(message),
		...(options.status ? { status: options.status } : {}),
		...(stack?.length ? { stack } : {}),
		...(cause ? { cause } : {}),
		...(detail ? { detail } : {}),
		at: new Date().toISOString()
	};
	console.error(JSON.stringify(entry));
	return requestId;
}

/** Backend errors already know their method, path and status. */
export function logBackendError(context: string, error: unknown, requestId?: string): string {
	const detail =
		error instanceof Error && 'detail' in error
			? ((error as Error & { detail: Detail }).detail ?? undefined)
			: undefined;
	const status =
		typeof detail?.status === 'number'
			? detail.status
			: error instanceof Error
				? Number(error.message.match(/: (\d{3})$/)?.[1]) || undefined
				: undefined;
	return logError(context, error, { requestId, status, detail });
}
