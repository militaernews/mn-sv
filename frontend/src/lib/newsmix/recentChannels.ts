/** Which channels somebody opened last, read from the pages this browser remembers. Pure. */
const CHANNEL = /^\/newsmix\/channel\/([^/?#]+)/;

/** Ids or @handles of the channel pages among `entries`, each once, in the same order. */
export function channelRefs(entries: readonly { href: string }[], limit = 6): string[] {
	const refs = entries
		.map((entry) => CHANNEL.exec(entry.href)?.[1])
		.filter((ref): ref is string => Boolean(ref) && ref !== 'new')
		.map((ref) => {
			try {
				return decodeURIComponent(ref);
			} catch {
				return ref;
			}
		});
	return [...new Set(refs)].slice(0, limit);
}
