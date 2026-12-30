/** What the texts of a channel cut from one of its posts. The collector does the same: it looks for
 *  the plain text without markup, ignores capitals, and passes on nothing from a channel with such
 *  texts unless one of them is in the post (backend/crates/collector/src/debloat.rs). Pure. */
export interface PostPart {
	text: string;
	cut: boolean;
}

function cutCandidates(cut: string): string[] {
	const stripped = cut.replace(/<[^a>]+>/g, '').trim();
	if (!stripped) return [];
	const alternatives: string[] = [];
	let current = '';
	for (let index = 0; index < stripped.length; index++) {
		const char = stripped[index];
		if (char === '\\' && stripped[index + 1] === '|') {
			current += '|';
			index++;
		} else if (char === '|') {
			const part = current.trim();
			if (part) alternatives.push(part);
			current = '';
		} else {
			current += char;
		}
	}
	const last = current.trim();
	if (last) alternatives.push(last);
	const whole = stripped.replace(/\\\|/g, '|').trim();
	const out: string[] = [];
	for (const candidate of [whole, ...alternatives]) {
		if (candidate && !out.includes(candidate)) out.push(candidate);
	}
	return out;
}

export function applyCuts(post: string, cuts: readonly string[]) {
	const groups = cuts.map(cutCandidates).filter((group) => group.length);
	if (!groups.length) return { parts: [{ text: post, cut: false }], passes: true };
	// One text after the other like the collector: an earlier one can take away part of a later one.
	let parts: PostPart[] = [{ text: post, cut: false }];
	for (const group of groups) {
		for (const text of group) {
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
	}
	return { parts, passes: parts.some((part) => part.cut) };
}
