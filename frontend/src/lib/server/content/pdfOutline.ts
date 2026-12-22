/** The table of contents a PDF carries: every section with its printed number and its page, and
 *  the pages of figures, tables and listings. It reads what LaTeX with hyperref writes, no more;
 *  anything else gives an empty outline and the page does without links into the PDF. */
import { inflateSync } from 'node:zlib';

export interface PaperSection {
	/** As printed, e.g. "8" or "8.2". */
	number: string;
	title: string;
	page: number;
}

export interface PaperOutline {
	pages: number;
	sections: PaperSection[];
	/** Pages of figure 1, 2, 3 …; the same for tables and listings. */
	figures: number[];
	tables: number[];
	listings: number[];
}

interface Target {
	page: number;
	/** Height on the page, measured from its lower edge. */
	y: number;
}

const refOf = (body: string | undefined, key: string) =>
	Number(body?.match(new RegExp(`/${key}\\s+(\\d+) 0 R`))?.[1] ?? 0);

/** All objects of the file by number, including the ones packed into compressed streams. */
function readObjects(pdf: string): Map<number, string> {
	const objects = new Map<number, string>();
	for (const match of pdf.matchAll(/(\d+) 0 obj\b/g)) {
		const start = match.index + match[0].length;
		const end = pdf.indexOf('endobj', start);
		objects.set(Number(match[1]), pdf.slice(start, end < 0 ? pdf.length : end));
	}
	for (const body of [...objects.values()]) {
		const head = body.slice(0, body.indexOf('stream'));
		if (!head.includes('/ObjStm')) continue;
		const from = body.match(/stream\r?\n/)!;
		const length = Number(head.match(/\/Length (\d+)/)?.[1]);
		const start = from.index! + from[0].length;
		const text = inflateSync(Buffer.from(body.slice(start, start + length), 'latin1')).toString(
			'latin1'
		);
		const first = Number(head.match(/\/First (\d+)/)?.[1]);
		// The stream opens with pairs of "object number, offset".
		const index = text.slice(0, first).trim().split(/\s+/).map(Number);
		for (let i = 0; i < index.length; i += 2)
			objects.set(
				index[i],
				text.slice(first + index[i + 1], first + (index[i + 3] ?? text.length))
			);
	}
	return objects;
}

/** Object numbers of the pages in reading order. */
function pageOrder(objects: Map<number, string>, node: number): number[] {
	const body = objects.get(node) ?? '';
	const kids = body.match(/\/Kids\s*\[([^\]]*)\]/)?.[1];
	if (kids === undefined) return [node];
	return [...kids.matchAll(/(\d+) 0 R/g)].flatMap((kid) => pageOrder(objects, Number(kid[1])));
}

/** Titles are either plain text in brackets or UTF-16 in hexadecimal. TeX quotes become real ones. */
function readTitle(body: string): string {
	const hex = body.match(/\/Title\s*<([0-9a-f]+)>/i)?.[1];
	const title = hex
		? Buffer.from(hex.replace(/^feff/i, ''), 'hex').swap16().toString('utf16le')
		: (body.match(/\/Title\s*\(((?:\\.|[^\\)])*)\)/)?.[1] ?? '').replace(/\\(.)/g, '$1');
	return title.replace(/``/g, '“').replace(/''/g, '”');
}

export function readOutline(bytes: Uint8Array): PaperOutline {
	const objects = readObjects(Buffer.from(bytes).toString('latin1'));
	const catalog = [...objects.values()].find((body) => body.includes('/Type/Catalog'));
	const pages = catalog ? pageOrder(objects, refOf(catalog, 'Pages')) : [];

	const targets = new Map<string, Target>();
	for (const body of objects.values()) {
		if (!body.includes('/Names[(')) continue;
		for (const [, name, ref] of body.matchAll(/\(([^()]+)\)\s*(\d+) 0 R/g)) {
			const at = objects.get(Number(ref))?.match(/(\d+) 0 R\s*\/XYZ\s+[\d.-]+\s+([\d.-]+)/);
			const page = at ? pages.indexOf(Number(at[1])) + 1 : 0;
			if (at && page) targets.set(name, { page, y: Number(at[2]) });
		}
	}

	const sections: PaperSection[] = [];
	const walk = (node: number) => {
		for (let item = node; item; item = refOf(objects.get(item), 'Next')) {
			const body = objects.get(item) ?? '';
			const name = body.match(/\/D\s*\(([^()]+)\)/)?.[1] ?? '';
			const number = name.match(/^(?:sub)*section\.([\d.]+)$/)?.[1];
			const target = targets.get(name);
			if (number && target) sections.push({ number, title: readTitle(body), page: target.page });
			walk(refOf(body, 'First'));
		}
	};
	walk(refOf(objects.get(refOf(catalog, 'Outlines')), 'First'));

	// Captions are numbered in the order they stand in the paper.
	const captions = (name: RegExp) =>
		[...targets]
			.filter(([key]) => name.test(key))
			.map(([, target]) => target)
			.toSorted((a, b) => a.page - b.page || b.y - a.y)
			.map((target) => target.page);

	return {
		pages: pages.length,
		sections,
		figures: captions(/^figure(\.caption)?\.\d+$/),
		tables: captions(/^table(\.caption)?\.\d+$/),
		listings: captions(/^lstlisting\.\d+$/)
	};
}
