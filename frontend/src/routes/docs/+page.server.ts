import { docNav } from '#lib/server/content/docs.js';

export const load = () => ({ nav: docNav() });
