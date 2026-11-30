/** Best-effort event reporting to the shared data API. Never blocks or fails a tool call. */
export async function report(
	uid: number,
	role: string,
	kind: 'mcp_call' | 'mcp_export',
	target: string
): Promise<void> {
	const base = process.env.MN_DATA_API_URL;
	if (!base) return;
	try {
		await fetch(`${base}/event`, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				authorization: `Bearer ${process.env.TELEGRAM_BOT_TOKEN ?? ''}`
			},
			body: JSON.stringify({ uid, role, kind, target, at: Date.now() }),
			signal: AbortSignal.timeout(2000)
		});
	} catch {
		// Telemetry is optional; the local counters remain the fallback.
	}
}
