import { DOCS } from '#lib/docs.js';

// Only the count reaches the browser; the docs themselves stay out of the home bundle.
export const load = () => ({ docCount: DOCS.length });
