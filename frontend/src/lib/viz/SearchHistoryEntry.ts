/** One past search, kept in localStorage. The results themselves are not
 * stored: only how many there were, so the entry stays a few hundred bytes. */
export interface SearchHistoryEntry {
	id: string;
	timestamp: number;
	results: number;
	searchParams: {
		tags: string[];
		startDate: string;
		endDate: string;
		imageFileName?: string;
		collection?: string;
	};
}
