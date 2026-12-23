/** Groups equal server errors, so that one broken request does not fill the list. */

export interface LoggedError {
	at: number;
	requestId: string;
	context: string;
	errorType: string;
	message: string;
	status?: number;
	route?: string;
}

export interface ErrorGroup {
	key: string;
	/** The newest one. */
	latest: LoggedError;
	count: number;
	firstAt: number;
	/** Every occurrence, newest first. */
	times: { at: number; requestId: string }[];
}

export type ErrorClass = 'server' | 'request' | 'silent';

/** `server`: 5xx, `request`: 4xx, `silent`: no answer at all. */
export function errorClass({ status }: Pick<LoggedError, 'status'>): ErrorClass {
	if (!status) return 'silent';
	return status >= 500 ? 'server' : 'request';
}

/** Numbers inside a message (ids, times) do not make it another error. */
const shape = (message: string) => message.replace(/\d+/g, '#');

/** Newest group first. Errors arrive newest first. */
export function groupErrors(errors: LoggedError[]): ErrorGroup[] {
	const groups = new Map<string, ErrorGroup>();
	for (const error of errors) {
		const { context, status, errorType, route, message } = error;
		const key = [context, status ?? errorType, route ?? '', shape(message)].join('|');
		const group = groups.get(key);
		const time = { at: error.at, requestId: error.requestId };
		if (!group) {
			groups.set(key, { key, latest: error, count: 1, firstAt: error.at, times: [time] });
			continue;
		}
		group.count += 1;
		group.firstAt = Math.min(group.firstAt, error.at);
		group.times.push(time);
	}
	return [...groups.values()];
}
