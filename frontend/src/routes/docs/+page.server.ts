import { loadDocs } from '#lib/server/content/docs.js';

export const load = () => ({ docs: loadDocs('index')! });
