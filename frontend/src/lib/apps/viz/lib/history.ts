import type { Link } from './SearchHit';

/** One channel that posted the image; oldest first, so index 0 is the origin. */
export interface Sighting extends Link {
	is_backup_channel: boolean;
}

export async function fetchHistory(itemId: number): Promise<Sighting[]> {
	const response = await fetch(`/viz/api/history/${itemId}`);
	if (!response.ok) return [];
	return (await response.json()) as Sighting[];
}
