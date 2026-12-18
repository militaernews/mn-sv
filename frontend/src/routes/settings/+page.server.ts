import { CHANGELOG } from '#lib/changelog.js';

// The changelog module is ~90 kB; the settings card shows two entries, so they
// travel in the page data instead of being fetched separately in the browser.
export const load = () => ({ recent: CHANGELOG.slice(0, 2) });
