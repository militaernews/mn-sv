/** Shared pieces for the markdown renderers built on `Bun.markdown`. */
export const escapeHtml = (text: string) =>
	text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ENTITIES: Record<string, string> = {
	'&amp;': '&',
	'&lt;': '<',
	'&gt;': '>',
	'&quot;': '"',
	'&#39;': "'"
};

export const escapeText = (text: string) => escapeHtml(text).replace(/'/g, '&#39;');

export const unescapeHtml = (text: string) =>
	text.replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity]);

/** The text of rendered inline HTML, with tags removed and entities decoded. */
export const htmlText = (html: string) => unescapeHtml(html.replace(/<[^>]*>/g, '')).trim();

const HARD_BREAK = ' \uE000hard-break\uE000';
const TAB = '\uE000tab\uE000';

/** Bun renders hard and soft line breaks alike, so mark hard breaks before parsing. */
export function markHardBreaks(source: string) {
	let fence: string | undefined;
	return source
		.split('\n')
		.map((line) => {
			const open = /^\s{0,3}(```+|~~~+)/.exec(line);
			if (open) {
				const marker = open[1][0];
				if (!fence) fence = marker;
				else if (fence === marker) fence = undefined;
				return line;
			}
			if (fence) return line.replaceAll('\t', TAB);
			if (/^(?:\t| {4})/.test(line)) return line;
			if (/(?: {2,}|\\)$/.test(line)) return line.replace(/(?: {2,}|\\)$/, HARD_BREAK);
			return line;
		})
		.join('\n');
}

export const restoreHardBreaks = (html: string) =>
	html.replaceAll(`${HARD_BREAK}\n`, '<br>').replaceAll(HARD_BREAK, '<br>');

/** The raw code of a code block, with the placeholders from parsing undone. */
export const codeText = (children: string) =>
	unescapeHtml(children).replaceAll(TAB, '\t').replace(/\n$/, '');
