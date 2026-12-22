import { json } from '@sveltejs/kit';
import { requireRight } from '#lib/server/auth/viewer.js';
import { logError } from '#lib/server/core/errorLog.js';
import { militaryAircraft } from '#lib/server/data/aircraft.js';

export const prerender = false;

/** Positions for the geo map's live layer. */
export async function GET({ locals }) {
	requireRight(locals, 'apps');
	try {
		return json(await militaryAircraft(), { headers: { 'cache-control': 'private, max-age=8' } });
	} catch (error) {
		logError('geo/aircraft', error);
		return json({ error: 'unavailable' }, { status: 502 });
	}
}
