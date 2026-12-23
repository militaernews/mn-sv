/** Dev sandbox: the fake data API next to a signed-in dev server.
 *
 * Usage: bun run dev:mock [role] [--port 5188]
 *
 * `role` fakes the signed-in viewer (admin, editor, pro; default pro), see
 * `frontend/src/hooks.server.ts`. `FAKE_DATA_PORT` moves the stub (default
 * 6100). Nothing opens a browser: use the printed URL with the in-app browser
 * preview. Ctrl-C stops both.
 */
import { startFakeDataApi } from './fakeDataApi.js';
import { busyNewsmix } from './fakeNewsmix.js';

const args = process.argv.slice(2);
const portAt = args.indexOf('--port');
const port = Number(portAt >= 0 ? args.splice(portAt, 2)[1] : 5188);
const role = args[0] ?? 'pro';
const dataPort = Number(process.env.FAKE_DATA_PORT ?? 6100);

const api = startFakeDataApi(dataPort, busyNewsmix);
console.log(`fake data API on ${api.url}`);

// Set before Vite loads the SvelteKit config, which reads them.
process.env.API_BASE_URL = api.url;
process.env.MN_DEV_AUTH = role;
process.env.TELEGRAM_BOT_TOKEN ??= 'dev-bot-token';
process.env.BACKEND_API_KEY ??= 'dev-backend-key';
process.env.MN_USAGE_FILE ??= '/tmp/mn-dev-mock-usage.json';

// Vite runs in this process, so Ctrl-C stops the server and the stub together.
const { createServer } = await import('vite');
const server = await createServer({ server: { port, host: '127.0.0.1' } });
await server.listen();
server.printUrls();

const shutdown = async () => {
	await server.close();
	api.stop(true);
	process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
