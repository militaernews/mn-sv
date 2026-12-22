import { legalParts } from '#lib/server/content/legal.js';

export const load = () => ({ parts: { de: legalParts('de'), en: legalParts('en') } });
