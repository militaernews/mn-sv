/** Compiler options shared by the CLI compile and the Vite plugin.
 *
 * `locale-modules` emits one module per language instead of one file per message
 * (8,000+ files), which keeps svelte-check and the test runs fast. The strategy
 * matches vite.config.ts so unit tests and the dev server read the same locale
 * source. */
export default {
	outputStructure: 'locale-modules',
	strategy: ['localStorage', 'preferredLanguage', 'baseLocale']
};
