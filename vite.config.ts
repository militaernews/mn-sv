import { paraglideVitePlugin } from '@inlang/paraglide-js';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import Icons from 'unplugin-icons/vite';
import vercelAdapter from '@sveltejs/adapter-vercel';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
	// One fixed dev port for this project so it never collides with the other
	// checkouts on this machine (tests and `--port` still override it).
	server: { port: 5188 },
	preview: { port: 5188 },
	// MapLibre resolves its worker next to its own module; pre-bundling breaks that URL.
	optimizeDeps: { exclude: ['maplibre-gl'] },
	plugins: [
		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './frontend/src/lib/paraglide',
			strategy: ['localStorage', 'preferredLanguage', 'baseLocale']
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
			// Notice new deploys so navigation can reload instead of requesting removed chunks.
			version: { pollInterval: 5 * 60 * 1000 },
			// Every page is prerendered; the fallback function runs on Vercel's Bun runtime (bunVersion in vercel.json)
			adapter: vercelAdapter({ runtime: 'bun1.x' })
		}),
		tailwindcss(),
		Icons({ compiler: 'svelte' })
	]
});
