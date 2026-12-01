import { forward } from '#lib/server/litfass.js';
import type { RequestHandler } from './$types';

// Public feed server API (feeds, media, events, Mini App calls), passed through unchanged.
export const prerender = false;

const pass: RequestHandler = ({ request, params }) => forward(request, `v1/${params.path}`);

export const GET = pass;
export const POST = pass;
export const OPTIONS = pass;
