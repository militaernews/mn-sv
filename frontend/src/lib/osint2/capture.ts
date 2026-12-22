/** Client for the capture endpoint: one page, fetched and parsed by the server.
 *
 * Errors keep the endpoint's code (`blocked-private-address`, `timeout`, …) so
 * the panel can explain what happened instead of "something failed". */
import type { CapturePage } from './types.js';

export class CaptureRequestError extends Error {
	constructor(
		readonly code: string,
		readonly status: number
	) {
		super(code);
	}
}

export async function captureUrl(url: string): Promise<CapturePage> {
	let response: Response;
	try {
		response = await fetch('/api/osint2/capture', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ url })
		});
	} catch {
		throw new CaptureRequestError('offline', 0);
	}
	const body = (await response.json().catch(() => ({}))) as { error?: string };
	if (!response.ok) {
		throw new CaptureRequestError(body.error ?? `http-${response.status}`, response.status);
	}
	return body as CapturePage;
}
