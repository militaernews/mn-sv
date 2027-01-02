/** Spawn the site's Vite dev server directly, with bounded memory and a clean stop. */

export interface SiteServer {
	server: ReturnType<typeof Bun.spawn>;
	origin: string;
}

export async function startSite(
	port: number,
	env: Record<string, string | undefined>,
	attempts = 480
): Promise<SiteServer> {
	const origin = `http://127.0.0.1:${port}`;
	const server = Bun.spawn(
		[
			'bun',
			'--smol',
			'node_modules/vite/bin/vite.js',
			'dev',
			'--port',
			String(port),
			'--host',
			'127.0.0.1'
		],
		{
			cwd: process.cwd(),
			env: {
				...process.env,
				BUN_JSC_forceRAMSize: '268435456',
				...env
			},
			stdout: 'ignore',
			stderr: process.env.E2E_VERBOSE ? 'inherit' : 'ignore'
		}
	);
	for (let attempt = 0; attempt < attempts; attempt++) {
		if (server.exitCode !== null || server.signalCode !== null) {
			throw new Error(`Dev server ended early: ${server.signalCode ?? server.exitCode}`);
		}
		try {
			if ((await fetch(origin, { signal: AbortSignal.timeout(1000) })).ok) {
				return { server, origin };
			}
		} catch {
			// Not listening yet.
		}
		await Bun.sleep(250);
	}
	await stopSite(server);
	throw new Error('Dev server did not become ready');
}

export async function stopSite(server: ReturnType<typeof Bun.spawn> | undefined) {
	if (!server) return;
	server.kill();
	await Promise.race([server.exited, Bun.sleep(5000)]);
}
