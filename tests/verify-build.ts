/**
 * Guard against baked auth redirects.
 *
 * While prerendering, SvelteKit's crawler follows every link. The auth-gated
 * apps redirect anonymous requests to /login in `hooks.server.ts`, and the
 * prerenderer records that redirect as a static Vercel rule - which then fires
 * for signed-in users too, so every app entry sent people to the login page.
 *
 * The build now prerenders from explicit entries (`prerender.crawl: false`), and
 * this check fails if an app entry ever ends up as a static redirect again.
 */
import { existsSync, readFileSync } from 'node:fs';

const CONFIG = '.vercel/output/config.json';
const APP_ENTRIES = ['/newsmix', '/viz', '/geo', '/chart', '/socmed', '/fwd'];

if (!existsSync(CONFIG)) {
	console.error(`${CONFIG} is missing; run \`bun run build\` first.`);
	process.exit(1);
}

interface Route {
	src?: string;
	status?: number;
	headers?: Record<string, string>;
}

const { routes = [] } = JSON.parse(readFileSync(CONFIG, 'utf8')) as { routes?: Route[] };

const baked = routes.filter((route) => {
	if (route.status !== 302 || !route.src) return false;
	const path = route.src.replace(/\?$/, '');
	return APP_ENTRIES.some((entry) => path === entry || path === `${entry}/`);
});

if (baked.length > 0) {
	console.error('Prerendering baked static auth redirects for app entries:');
	for (const route of baked) console.error(`  ${route.src} -> ${route.headers?.Location ?? '?'}`);
	console.error('App entry pages must stay dynamic; check `prerender.crawl` in vite.config.ts.');
	process.exit(1);
}

console.log('Build output is clean: no static auth redirects for app entries.');
