import { readFileSync } from 'node:fs';
import { paraglideVitePlugin } from '@inlang/paraglide-js';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import Icons from 'unplugin-icons/vite';
import vercelAdapter from '@sveltejs/adapter-vercel';
import bunAdapter from '@sveltejs/adapter-bun';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** Hashes of the inline scripts in app.html (Telegram SDK loader, theme). SvelteKit
 * hashes or nonces only the scripts it renders itself, so these are allowed here. */
const templateScriptHashes = [
	...readFileSync('frontend/src/app.html', 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)
].map(
	([, body]) => `sha256-${new Bun.CryptoHasher('sha256').update(body).digest('base64')}` as const
);

export default defineConfig(({ command }) => ({
	// One fixed dev port for this project so it never collides with the other
	// checkouts on this machine (tests and `--port` still override it).
	server: {
		port: 5188,
		watch: {
			ignored: (path) =>
				/[\\/](node_modules|\.git|build|dist|\.vercel)[\\/]/.test(path) ||
				(path.includes('.svelte-kit') && !path.includes('paraglide'))
		}
	},
	preview: { port: 5188 },
	// MapLibre resolves its worker next to its own module; pre-bundling breaks that URL.
	optimizeDeps: { exclude: ['maplibre-gl'] },
	plugins: [
		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './frontend/src/lib/paraglide',
			strategy: ['localStorage', 'preferredLanguage', 'baseLocale'],
			// Keep dev fast with a few physical locale files, and let production
			// builds tree-shake every message through virtual modules.
			outputStructure: command === 'serve' ? 'locale-modules' : 'virtual-modules'
		}),
		sveltekit({
			preprocess: vitePreprocess(),
			files: {
				src: 'frontend/src',
				assets: 'frontend/static',
				hooks: { server: 'frontend/src/hooks.server.ts' }
			},
			// The crawler follows every link while prerendering, including the
			// auth-gated apps. Without cookies the hook redirects those to /login,
			// and the prerenderer bakes that redirect into a static Vercel rule that
			// then fires for signed-in users too. Prerender the static pages from
			// explicit entries instead; routes with `prerender = false` stay dynamic.
			prerender: { crawl: false, entries: ['*'] },
			// Scripts run only from this origin, SvelteKit's own inline scripts (hashed on
			// prerendered pages, with a nonce on rendered ones), the app.html scripts and
			// the Telegram Mini App SDK. Styles, images, tiles and connections stay open:
			// the maps and tools load from many hosts. frame-ancestors is a header, set in
			// vercel.json, because prerendered pages carry this policy in a <meta> tag.
			csp: {
				mode: 'auto',
				directives: {
					// Svelte marks images with onload/onerror="this.__e=event" so it can replay
					// events that fire before hydration; 'unsafe-hashes' allows just that body.
					'script-src': [
						'self',
						...templateScriptHashes,
						'unsafe-hashes',
						'sha256-7dQwUgLau1NFCCGjfn9FsYptB6ZtWxJin6VohGIu20I=',
						'https://telegram.org'
					],
					// MapLibre runs its worker from a blob URL.
					'worker-src': ['self', 'blob:'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self']
				}
			},
			// Notice new deploys so navigation can reload instead of requesting removed chunks.
			version: { pollInterval: 5 * 60 * 1000 },
			// Every page is prerendered; the fallback function runs on Vercel's Bun runtime (bunVersion in vercel.json)
			adapter: process.env.VERCEL
				? vercelAdapter({ runtime: 'bun1.x' })
				: bunAdapter({ buildOptions: { compile: { aot: true } } })
		}),
		tailwindcss(),
		Icons({ compiler: 'svelte' })
	]
}));
