/** What the texts of a channel cut from one of its posts. The collector does the same: it looks for
 *  the plain text without markup, ignores capitals, and passes on nothing from a channel with such
 *  texts unless one of them is in the post (backend/crates/collector/src/debloat.rs). Pure. */
export interface PostPart {
	text: string;
	cut: boolean;
}

export function applyCuts(post: string, cuts: readonly string[]) {
	const texts = cuts.map((cut) => cut.replace(/<[^a>]+>/g, '').trim()).filter(Boolean);
	if (!texts.length) return { parts: [{ text: post, cut: false }], passes: true };
	// One text after the other like the collector: an earlier one can take away part of a later one.
	let parts: PostPart[] = [{ text: post, cut: false }];
	for (const text of texts) {
		const find = new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu');
		parts = parts.flatMap((part) => {
			if (part.cut) return [part];
			const pieces: PostPart[] = [];
			let from = 0;
			for (const hit of part.text.matchAll(find)) {
				if (hit.index > from) pieces.push({ text: part.text.slice(from, hit.index), cut: false });
				pieces.push({ text: hit[0], cut: true });
				from = hit.index + hit[0].length;
			}
			if (from < part.text.length) pieces.push({ text: part.text.slice(from), cut: false });
			return pieces;
		});
	}
	return { parts, passes: parts.some((part) => part.cut) };
}
