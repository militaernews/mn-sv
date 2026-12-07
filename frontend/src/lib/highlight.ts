/** Split text into plain and matched parts for highlighting a search needle. */
export interface Segment {
	text: string;
	hit: boolean;
}

export function highlight(value: string, query: string): Segment[] {
	const needle = query.trim().toLowerCase();
	if (!needle) return [{ text: value, hit: false }];
	const lower = value.toLowerCase();
	const parts: Segment[] = [];
	let i = 0;
	while (i < value.length) {
		const j = lower.indexOf(needle, i);
		if (j < 0) {
			parts.push({ text: value.slice(i), hit: false });
			break;
		}
		if (j > i) parts.push({ text: value.slice(i, j), hit: false });
		parts.push({ text: value.slice(j, j + needle.length), hit: true });
		i = j + needle.length;
	}
	return parts;
}
