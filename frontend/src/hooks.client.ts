/** Browser-side error reporting.
 *
 * Errors thrown while hydrating or rendering in the browser never reach the
 * server, so they left no trace in the platform logs. Each one is sent to
 * `/api/client-error`, which writes it to the same structured error log as
 * server faults, under the reference shown on the error page.
 */
import type { ClientInit, HandleClientError } from '@sveltejs/kit/hooks';

const MAX_REPORTS = 5;
let reports = 0;

function newRequestId(): string {
	return crypto.randomUUID().replaceAll('-', '').slice(0, 12);
}

function describe(error: unknown): { name: string; message: string; stack?: string } {
	if (error instanceof Error)
		return { name: error.name, message: error.message, stack: error.stack };
	try {
		return { name: 'Error', message: typeof error === 'string' ? error : JSON.stringify(error) };
	} catch {
		return { name: 'Error', message: String(error) };
	}
}

function report(kind: string, error: unknown, requestId: string, route?: string | null) {
	if (reports >= MAX_REPORTS) return;
	reports += 1;
	try {
		const body = JSON.stringify({
			kind,
			requestId,
			...describe(error),
			path: location.pathname,
			route: route ?? undefined
		});
		// text/plain keeps the beacon a simple request that every browser sends.
		const blob = new Blob([body], { type: 'text/plain' });
		if (!navigator.sendBeacon?.('/api/client-error', blob)) {
			void fetch('/api/client-error', { method: 'POST', body: blob, keepalive: true }).catch(
				() => {}
			);
		}
	} catch {
		// Reporting must never cause another error.
	}
}

export const handleError: HandleClientError = ({ error, event, kind }) => {
	// App and framework errors (404, 403, …) are answers, not faults.
	if (kind !== 'unknown') return;
	const requestId = newRequestId();
	report('handleError', error, requestId, event.route?.id);
	return { message: `Something went wrong (ref ${requestId}).`, requestId };
};

export const init: ClientInit = () => {
	// Errors outside rendering (event handlers, timers) don't reach handleError.
	window.addEventListener('error', (event: ErrorEvent) =>
		report('window.error', event.error ?? event.message, newRequestId())
	);
	window.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) =>
		report('unhandledrejection', event.reason, newRequestId())
	);
};
