import type { Stored } from '#lib/admin/viz.js';
import { backendJson } from '../core/backend.js';

/** The collections of the picture archive with the number of pictures in each. Read fresh, not
 *  from the copy the search page keeps for ten minutes. */
export const storedCollections = () =>
	backendJson<Stored[]>('/api/collections', { signal: AbortSignal.timeout(5_000) });
