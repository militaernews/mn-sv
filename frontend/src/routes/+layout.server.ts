import { building } from '$app/env';
import { viewerPayload } from '#lib/server/auth/viewer.js';
import type { LayoutServerLoad } from './$types';

/**
 * The viewer the hook already resolved for this request, so the header shows
 * the right button in its first paint without a client round trip.
 *
 * Prerendered pages are built once for everybody: during the build there is no
 * viewer, so they carry null and the browser resolves it after load instead.
 */
export const load: LayoutServerLoad = ({ locals }) =>
	building ? { viewer: null } : { viewer: viewerPayload(locals.viewer) };
