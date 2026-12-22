/** Military aircraft from adsb.lol. The service may not be called from other sites' pages, so
 *  the server asks for everybody: at most once in ten seconds, however many maps are open. */
import { cleanAircraft, type Aircraft } from '#lib/geo/aircraft.js';
import { cached } from '#lib/server/core/cache.js';

const SOURCE = 'https://api.adsb.lol/v2/mil';

export interface AircraftNow {
	/** When the positions were fetched, in milliseconds. */
	at: number;
	list: Aircraft[];
}

export const militaryAircraft = (): Promise<AircraftNow> =>
	cached('geo:aircraft', { ttlMs: 10_000, staleMs: 120_000 }, async () => {
		const response = await fetch(SOURCE, { signal: AbortSignal.timeout(8_000) });
		if (!response.ok) throw new Error(`adsb.lol answered ${response.status}`);
		return { at: Date.now(), list: cleanAircraft(await response.json()) };
	});
