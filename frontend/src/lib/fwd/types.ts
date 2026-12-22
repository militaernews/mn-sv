/** What the short links view gets from the server. */
export interface ShortLink {
	id: number;
	author: string;
	target: string;
	title: string;
	/** Milliseconds. */
	createdAt: number;
	short: string;
}

/** The figures of all links of the team together. */
export interface LinkStats {
	links: number;
	clicks: number;
	perDay: { day: string; clicks: number }[];
	top: { id: number; title: string; target: string; clicks: number }[];
	recent: { linkId: number; title: string; address: string; at: number }[];
}

/** The answer of the last form action. */
export type LinkAnswer =
	| { created: ShortLink; error?: undefined }
	| { deleted: number; error?: undefined }
	| { error: string; target?: string; title?: string; created?: undefined }
	| null;
