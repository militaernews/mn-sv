/** MapLibre with its worker wired up for bundled builds.
 *
 * MapLibre 6 looks for `maplibre-gl-worker.mjs` next to its own module. After
 * bundling, that module is a hashed chunk and the worker file is not emitted,
 * so the worker 404s and no GeoJSON or vector source ever draws. Shipping the
 * (self-contained) worker as an asset and pointing MapLibre at it fixes that. */
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

export async function loadMaplibre() {
	const lib = await import('maplibre-gl');
	lib.setWorkerUrl(workerUrl);
	return lib;
}
