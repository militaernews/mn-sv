import type { Link } from './SearchHit.js';

/** One channel that posted the picture. The service answers with the oldest first. */
export interface Sighting extends Link {
	is_backup_channel: boolean;
}

/** Every post of a picture, or null when the service does not answer. */
export async function fetchHistory(itemId: number): Promise<Sighting[] | null> {
	try {
		const response = await fetch(`/viz/api/history/${itemId}`);
		return response.ok ? ((await response.json()) as Sighting[]) : null;
	} catch {
		return null;
	}
}
