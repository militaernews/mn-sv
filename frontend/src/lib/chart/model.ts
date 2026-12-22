/**
 * The chart document and everything that can be worked out from it without a browser:
 * reading pasted tables, picking the rows and series to draw, and judging which chart
 * type fits. No Svelte, no DOM, so it is unit-tested in `tests/frontend/chartModel.test.ts`.
 */
import { MUTED_SERIES, PALETTES, alike, readable, type PaletteId } from './colour.js';

export const CHART_TYPES = [
	'bar',
	'column',
	'line',
	'area',
	'step',
	'scatter',
	'pie',
	'heatmap'
] as const;
export type ChartType = (typeof CHART_TYPES)[number];

/** Types that draw along a continuous axis; the others compare categories. */
export const TREND_TYPES: readonly ChartType[] = ['line', 'area', 'step', 'scatter'];
export const isTrend = (type: ChartType) => TREND_TYPES.includes(type);

export type ColumnType = 'text' | 'number' | 'date';
export const COLUMN_TYPES: readonly ColumnType[] = ['text', 'number', 'date'];

/** Fixed picture sizes, so a chart looks the same whatever screen it was made on. */
export const FORMATS = {
	wide: { width: 1280, height: 720 },
	square: { width: 1080, height: 1080 },
	tall: { width: 1080, height: 1350 }
} as const;
export type Format = keyof typeof FORMATS;

export type Order = 'entered' | 'largest' | 'name';
export type Layout = 'stacked' | 'grouped' | 'share';

export interface Table {
	headers: string[];
	types: ColumnType[];
	rows: string[][];
}

export interface ChartDoc {
	type: ChartType;
	format: Format;
	title: string;
	subtitle: string;
	/** Where the figures come from; printed in the picture's corner. */
	source: string;
	table: Table;
	palette: PaletteId;
	/** Own colours by series name (by slice name for a pie). */
	colors: Record<string, string>;
	order: Order;
	layout: Layout;
	/** Leave out rows whose values are all zero or empty. */
	hideEmpty: boolean;
	/** Show only the largest N rows and add up the rest; 0 shows all. */
	limit: number;
	/** Upper end of the value axis; 0 picks one. */
	max: number;
	/** Write the values next to the bars and line ends. */
	values: boolean;
	/** Added after every value, for example "km²" or "%". */
	unit: string;
	xLabel: string;
	yLabel: string;
	/** The one bar, slice or line that stands out while the others step back. */
	focus: string | null;
}

export const emptyTable = (): Table => ({
	headers: ['', ''],
	types: ['text', 'number'],
	rows: [
		['', ''],
		['', ''],
		['', '']
	]
});

export const newDoc = (change: Partial<ChartDoc> = {}): ChartDoc => ({
	type: 'bar',
	format: 'wide',
	title: '',
	subtitle: '',
	source: '',
	table: emptyTable(),
	palette: 'clear',
	colors: {},
	order: 'entered',
	layout: 'stacked',
	hideEmpty: true,
	limit: 0,
	max: 0,
	values: true,
	unit: '',
	xLabel: '',
	yLabel: '',
	focus: null,
	...change
});

// ── Reading values ──────────────────────────────────────────────────────────

/**
 * A number written the way people type it: "1,234.5", "1.234,5", "42 000", "12 %".
 * A single separator followed by exactly three digits counts as thousands ("1.234").
 */
export function parseNumber(raw: string): number | null {
	let text = raw.trim().replace(/[\s\u00a0\u202f'’]/g, '');
	text = text.replace(/^[~≈><+]+/, '').replace(/[%‰€$£₴₽]|[a-zа-яµ²³]+$/gi, '');
	text = text.replace(/^[−–]/, '-');
	if (!/^-?[\d.,]*\d[\d.,]*$/.test(text)) return null;
	const dot = text.lastIndexOf('.');
	const comma = text.lastIndexOf(',');
	if (dot >= 0 && comma >= 0) {
		const decimal = dot > comma ? '.' : ',';
		const thousands = decimal === '.' ? ',' : '.';
		text = text.replaceAll(thousands, '').replace(decimal, '.');
	} else if (dot >= 0 || comma >= 0) {
		const mark = dot >= 0 ? '.' : ',';
		const parts = text.split(mark);
		const grouped =
			parts.slice(1).every((part) => part.length === 3) && /^-?[1-9]\d{0,2}$/.test(parts[0]);
		if (parts.length > 2 && !grouped) return null;
		text = grouped ? parts.join('') : parts.join('.');
	}
	const value = Number(text);
	return Number.isFinite(value) ? value : null;
}

const DAY = 86_400_000;

/** A calendar day as UTC time: "2024-05-10", "10.05.2024", "10/05/2024", "2024-05". */
export function parseDay(raw: string): number | null {
	const text = raw.trim();
	let match = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/.exec(text);
	let parts = match ? [Number(match[1]), Number(match[2]), Number(match[3] ?? 1)] : null;
	if (!parts) {
		match = /^(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})$/.exec(text);
		if (match) {
			const year = Number(match[3]);
			parts = [year < 100 ? 2000 + year : year, Number(match[2]), Number(match[1])];
		}
	}
	if (!parts) return null;
	const [year, month, day] = parts;
	const time = Date.UTC(year, month - 1, day);
	const date = new Date(time);
	return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? time : null;
}

export function detectType(values: string[]): ColumnType {
	const filled = values.map((value) => value.trim()).filter(Boolean);
	if (!filled.length) return 'number';
	if (filled.every((value) => parseDay(value) !== null)) return 'date';
	if (filled.every((value) => parseNumber(value) !== null)) return 'number';
	return 'text';
}

/** Splits delimited text into cells; quoted cells may hold the delimiter and line breaks. */
export function splitCells(text: string, delimiter: string): string[][] {
	const rows: string[][] = [];
	let row: string[] = [];
	let cell = '';
	let quoted = false;
	const input = text.replace(/\r\n?/g, '\n');
	for (let index = 0; index < input.length; index++) {
		const char = input[index];
		if (quoted) {
			if (char !== '"') cell += char;
			else if (input[index + 1] === '"') {
				cell += '"';
				index++;
			} else quoted = false;
		} else if (char === '"' && cell.trim() === '') {
			quoted = true;
			cell = '';
		} else if (char === delimiter || char === '\n') {
			row.push(cell.trim());
			cell = '';
			if (char === '\n') {
				rows.push(row);
				row = [];
			}
		} else cell += char;
	}
	if (cell !== '' || row.length) rows.push([...row, cell.trim()]);
	return rows.filter((cells) => cells.some((value) => value !== ''));
}

/** Spreadsheets copy tabs, German CSV files use semicolons, others commas. */
export function guessDelimiter(text: string): string {
	const lines = text
		.split(/\r?\n/)
		.filter((line) => line.trim())
		.slice(0, 8);
	let best = ',';
	let score = 0;
	for (const delimiter of ['\t', ';', ',', '|']) {
		const widths = lines.map((line) => splitCells(line, delimiter)[0]?.length ?? 0);
		const smallest = Math.min(...widths);
		if (smallest > 1 && smallest > score) {
			score = smallest;
			best = delimiter;
		}
	}
	return best;
}

export const MAX_ROWS = 200;
export const MAX_COLUMNS = 12;

/** A whole table from pasted text or a file; null when there is nothing to chart in it. */
export function parseTable(text: string): Table | null {
	const cells = splitCells(text, guessDelimiter(text));
	const width = Math.min(MAX_COLUMNS, Math.max(0, ...cells.map((row) => row.length)));
	if (width < 2 || !cells.length) return null;
	const square = cells.map((row) => Array.from({ length: width }, (_, i) => row[i] ?? ''));
	// Without a heading row the first line already holds figures.
	const headless = square[0].slice(1).every((cell) => parseNumber(cell) !== null);
	const headers = headless ? square[0].map(() => '') : square[0];
	const rows = (headless ? square : square.slice(1)).slice(0, MAX_ROWS);
	if (!rows.length) return null;
	const types = headers.map((_, column) => {
		const type = detectType(rows.map((row) => row[column]));
		// A first column of plain years or names labels the rows; it is not a series.
		return column === 0 && type === 'number' ? 'text' : type;
	});
	if (!types.slice(1).includes('number')) return null;
	return { headers, types, rows };
}

/** Writes copied cells into the table from one cell on, growing it as needed. */
export function pasteInto(table: Table, text: string, row: number, column: number): Table {
	const cells = splitCells(text, text.includes('\t') ? '\t' : guessDelimiter(text));
	if (!cells.length) return table;
	const width = Math.min(
		MAX_COLUMNS,
		Math.max(table.headers.length, column + Math.max(...cells.map((line) => line.length)))
	);
	const height = Math.min(MAX_ROWS, Math.max(table.rows.length, row + cells.length));
	const headers = Array.from({ length: width }, (_, i) => table.headers[i] ?? '');
	const rows = Array.from({ length: height }, (_, r) =>
		Array.from(
			{ length: width },
			(_, c) => cells[r - row]?.[c - column] ?? table.rows[r]?.[c] ?? ''
		)
	);
	const types = headers.map((_, i) => table.types[i] ?? detectType(rows.map((line) => line[i])));
	return { headers, types, rows };
}

/** The table as tab-separated text, ready for a spreadsheet. */
export const tableText = (table: Table) =>
	[table.headers, ...table.rows]
		.map((row) => row.map((cell) => cell.replace(/[\t\n]/g, ' ')).join('\t'))
		.join('\n');

// ── What gets drawn ─────────────────────────────────────────────────────────

export interface Series {
	/** Column in the table. */
	column: number;
	name: string;
	color: string;
}

export interface Row {
	name: string;
	/** One value per series, in series order; null where the cell is empty. */
	values: (number | null)[];
	total: number;
	/** Position in the table; -1 for the row that adds up the rest. */
	index: number;
}

/** Name of a column or row that has none yet: "Series 2", "Row 3" in the reader's language. */
export interface Naming {
	series: (n: number) => string;
	row: (n: number) => string;
	/** The row that adds up what the limit leaves out. */
	rest: string;
	/** Under the sum in the middle of a pie. */
	total: string;
}
export const PLAIN_NAMES: Naming = {
	series: (n) => `Series ${n}`,
	row: (n) => `Row ${n}`,
	rest: 'Other',
	total: 'Total'
};

/** Columns after the first that hold numbers. A "Total" column would count everything twice. */
export function seriesOf(doc: ChartDoc, names: Naming = PLAIN_NAMES): Series[] {
	const palette = PALETTES[doc.palette];
	const columns = doc.table.headers
		.map((header, column) => ({ header: header.trim(), column }))
		.filter(({ column }) => column > 0 && doc.table.types[column] === 'number');
	const kept =
		columns.length > 2
			? columns.filter(({ header }) => !/^(total|gesamt|summe|разом|всього)$/i.test(header))
			: columns;
	return kept.map(({ header, column }, index) => {
		const name = header || names.series(column);
		return { column, name, color: doc.colors[name] ?? palette[index] ?? MUTED_SERIES };
	});
}

const sum = (values: (number | null)[]) =>
	values.reduce<number>((total, value) => total + (value ?? 0), 0);

/** The rows in drawing order, with empty ones left out and the tail added up on request. */
export function rowsOf(doc: ChartDoc, series: Series[], names: Naming = PLAIN_NAMES): Row[] {
	let rows: Row[] = doc.table.rows
		.map((cells, index) => {
			const values = series.map(({ column }) => parseNumber(cells[column] ?? ''));
			return { name: cells[0]?.trim() || names.row(index + 1), values, total: sum(values), index };
		})
		.filter((row) => doc.table.rows[row.index].some((cell) => cell.trim() !== ''));
	// Along a time axis a zero is a finding; only days without any figure drop out.
	if (isTrend(doc.type)) return rows.filter((row) => row.values.some((value) => value !== null));
	if (doc.hideEmpty) rows = rows.filter((row) => row.values.some((value) => value));

	const bySize = (a: Row, b: Row) => b.total - a.total || a.index - b.index;
	let rest: Row | null = null;
	if (doc.limit > 0 && rows.length > doc.limit) {
		const largest = new Set([...rows].sort(bySize).slice(0, doc.limit));
		const tail = rows.filter((row) => !largest.has(row));
		rows = rows.filter((row) => largest.has(row));
		rest = {
			name: `${names.rest} (${tail.length})`,
			values: series.map((_, i) => sum(tail.map((row) => row.values[i]))),
			total: sum(tail.map((row) => row.total)),
			index: -1
		};
	}
	if (doc.order === 'largest') rows = [...rows].sort(bySize);
	else if (doc.order === 'name')
		rows = [...rows].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
	return rest ? [...rows, rest] : rows;
}

export type AxisKind = 'date' | 'number' | 'text';

/** How the first column spreads along the axis of a line, area, step or scatter chart. */
export function axisOf(table: Table): AxisKind {
	const cells = table.rows.map((row) => row[0]?.trim() ?? '').filter(Boolean);
	if (cells.length < 2) return 'text';
	if (cells.every((cell) => parseDay(cell) !== null)) return 'date';
	if (table.types[0] === 'number' && cells.every((cell) => parseNumber(cell) !== null))
		return 'number';
	return 'text';
}

export const axisValue = (cell: string, axis: AxisKind) =>
	axis === 'date' ? parseDay(cell) : axis === 'number' ? parseNumber(cell) : null;

/** Whole days between the first and the last date, to pick the date labels. */
export const daysBetween = (from: number, to: number) => Math.round((to - from) / DAY);

// ── Advice ──────────────────────────────────────────────────────────────────

/** Types ordered by how well they suit the table, the best one first. */
export function recommend(table: Table): ChartType[] {
	const doc = newDoc({ table });
	const series = seriesOf(doc);
	const rows = rowsOf(doc, series);
	const overTime = axisOf(table) !== 'text';
	const score: Record<ChartType, number> = {
		bar: 5,
		column: 4,
		line: 1,
		area: 0,
		step: 0,
		scatter: 0,
		pie: 0,
		heatmap: 0
	};
	if (overTime) {
		score.line = 9;
		score.area = series.length === 1 ? 8 : 4;
		score.step = 6;
		score.column = rows.length <= 12 ? 5 : 2;
		score.bar = 1;
		score.scatter = rows.length > 25 ? 7 : 3;
	} else {
		const longNames = rows.some((row) => row.name.length > 12);
		if (rows.length <= 8 && !longNames) score.column = 6;
		if (series.length === 1 && rows.length >= 2 && rows.length <= 6) score.pie = 4.5;
		// A heatmap needs many figures; with mostly empty cells bars say more.
		const figures = rows.reduce((sum, row) => sum + row.values.filter(Boolean).length, 0);
		const dense = figures / (rows.length * series.length || 1) > 0.6;
		if (series.length >= 4 && rows.length >= 5 && dense) score.heatmap = 7;
		else if (series.length >= 3) score.heatmap = 3;
	}
	return [...CHART_TYPES].sort((a, b) => score[b] - score[a]);
}

export type AdviceId =
	| 'notNumbers'
	| 'betterType'
	| 'manySlices'
	| 'manyBars'
	| 'manySeries'
	| 'longNames'
	| 'alike'
	| 'faint'
	| 'noTitle'
	| 'noSource';

export interface Advice {
	id: AdviceId;
	/** Numbers and names for the sentence. */
	count?: number;
	names?: [string, string];
	type?: ChartType;
	/** One tap applies this; hints without it point at a field to fill in. */
	fix?: Partial<ChartDoc>;
}

/** Cells in a number column that are no numbers, as [row, column]. */
export function badCells(table: Table): [number, number][] {
	const bad: [number, number][] = [];
	table.rows.forEach((row, r) =>
		row.forEach((cell, c) => {
			if (!cell.trim()) return;
			const wrong =
				(table.types[c] === 'number' && parseNumber(cell) === null) ||
				(table.types[c] === 'date' && parseDay(cell) === null);
			if (wrong) bad.push([r, c]);
		})
	);
	return bad;
}

/** What would make this chart easier to read, the most important point first. */
export function advise(doc: ChartDoc, names: Naming = PLAIN_NAMES): Advice[] {
	const list: Advice[] = [];
	const series = seriesOf(doc, names);
	const rows = rowsOf(doc, series, names);
	const bad = badCells(doc.table).length;
	if (bad) list.push({ id: 'notNumbers', count: bad });
	if (!series.length || !rows.length) return list;

	const overTime = axisOf(doc.table) !== 'text';
	if (overTime && (doc.type === 'pie' || (doc.type === 'bar' && rows.length > 4)))
		list.push({ id: 'betterType', type: 'line', fix: { type: 'line' } });
	else if (!overTime && ['line', 'area', 'step'].includes(doc.type))
		list.push({ id: 'betterType', type: 'bar', fix: { type: 'bar' } });
	else if (doc.type === 'pie' && rows.length > 7)
		list.push({ id: 'manySlices', count: rows.length, fix: { limit: 5, order: 'largest' } });
	else if (doc.type === 'column' && rows.length <= 25 && rows.some((row) => row.name.length > 16))
		list.push({ id: 'longNames', type: 'bar', fix: { type: 'bar' } });
	if ((doc.type === 'bar' && rows.length > 18) || (doc.type === 'column' && rows.length > 24))
		list.push({ id: 'manyBars', count: rows.length, fix: { limit: 12, order: 'largest' } });

	const palette = PALETTES[doc.palette];
	const colored = doc.type !== 'heatmap' && doc.type !== 'pie';
	if (colored && series.length > palette.length)
		list.push({
			id: 'manySeries',
			count: series.length,
			...(doc.palette === 'clear' ? {} : { fix: { palette: 'clear' as const } })
		});
	if (colored) {
		const faint = series.find(({ color }) => !readable(color));
		const reset = { colors: {} };
		if (faint) list.push({ id: 'faint', names: [faint.name, ''], fix: reset });
		else if (Object.keys(doc.colors).length) {
			pairs: for (let a = 0; a < series.length; a++)
				for (let b = a + 1; b < series.length; b++)
					if (alike(series[a].color, series[b].color)) {
						list.push({ id: 'alike', names: [series[a].name, series[b].name], fix: reset });
						break pairs;
					}
		}
	}
	if (!doc.title.trim()) list.push({ id: 'noTitle' });
	if (!doc.source.trim()) list.push({ id: 'noSource' });
	return list;
}

/** How many rows the picture leaves out because they hold no values. */
export function hiddenRows(doc: ChartDoc): number {
	if (!doc.hideEmpty) return 0;
	const series = seriesOf(doc);
	return (
		rowsOf({ ...doc, hideEmpty: false, limit: 0 }, series).length -
		rowsOf({ ...doc, limit: 0 }, series).length
	);
}

// ── Saved and shared documents ──────────────────────────────────────────────

const isRecord = (raw: unknown): raw is Record<string, unknown> =>
	!!raw && typeof raw === 'object' && !Array.isArray(raw);
const text = (raw: unknown, max: number) =>
	typeof raw === 'string' || typeof raw === 'number' ? String(raw).slice(0, max) : '';
const oneOf = <T extends string>(raw: unknown, list: readonly T[], fallback: T): T =>
	list.includes(raw as T) ? (raw as T) : fallback;
const count = (raw: unknown, max: number) => {
	const value = Number(raw);
	return Number.isFinite(value) && value > 0 ? Math.min(max, value) : 0;
};

export function cleanTable(raw: unknown): Table {
	if (!isRecord(raw) || !Array.isArray(raw.headers) || !Array.isArray(raw.rows))
		return emptyTable();
	const headers = raw.headers.slice(0, MAX_COLUMNS).map((header) => text(header, 80));
	if (headers.length < 2) return emptyTable();
	const rows = raw.rows
		.filter(Array.isArray)
		.slice(0, MAX_ROWS)
		.map((row) => headers.map((_, i) => text(row[i], 200)));
	const given: unknown[] = Array.isArray(raw.types)
		? raw.types
		: Array.isArray(raw.colTypes)
			? raw.colTypes
			: [];
	const types = headers.map((_, i) =>
		oneOf(given[i], COLUMN_TYPES, detectType(rows.map((row) => row[i])))
	);
	return { headers, types, rows };
}

const HEX = /^#[0-9a-f]{6}$/i;

function cleanColors(raw: unknown): Record<string, string> {
	if (!isRecord(raw)) return {};
	return Object.fromEntries(
		Object.entries(raw)
			.filter((entry): entry is [string, string] => typeof entry[1] === 'string')
			.filter(([, color]) => HEX.test(color))
			.slice(0, 60)
	);
}

/** Turns anything (browser storage, a shared link) into a document that can be drawn. */
export function cleanDoc(raw: unknown): ChartDoc | null {
	if (!isRecord(raw)) return null;
	return newDoc({
		type: oneOf(raw.type, CHART_TYPES, 'bar'),
		format: oneOf(raw.format, Object.keys(FORMATS) as Format[], 'wide'),
		title: text(raw.title, 200),
		subtitle: text(raw.subtitle, 200),
		source: text(raw.source, 120),
		table: cleanTable(raw.table),
		palette: oneOf(raw.palette, Object.keys(PALETTES) as PaletteId[], 'clear'),
		colors: cleanColors(raw.colors),
		order: oneOf(raw.order, ['entered', 'largest', 'name'] as const, 'entered'),
		layout: oneOf(raw.layout, ['stacked', 'grouped', 'share'] as const, 'stacked'),
		hideEmpty: raw.hideEmpty !== false,
		limit: Math.round(count(raw.limit, 50)),
		max: count(raw.max, 1e15),
		values: raw.values !== false,
		unit: text(raw.unit, 12),
		xLabel: text(raw.xLabel, 80),
		yLabel: text(raw.yLabel, 80),
		focus: typeof raw.focus === 'string' ? raw.focus.slice(0, 200) : null
	});
}

const OLD_STANDARD = [
	...['#ff0000', '#ffaa00', '#ffdd00', '#666666'],
	...['#ff4444', '#44aaff', '#44ff88', '#cc44ff', '#888888']
];

/**
 * Charts made before the rebuild (`chartDataV4`): one table for bars and one for lines.
 * Returns the chart that was open and, when it holds data, the other one.
 */
export function fromVersion4(raw: unknown): { open: ChartDoc; other: ChartDoc | null } | null {
	if (!isRecord(raw)) return null;
	const type = oneOf(raw.chartMode, CHART_TYPES, 'bar');
	// The old tool wrote its standard colours into every chart; only colours somebody chose
	// are carried over, the others follow the new sets.
	const chosen = (colors: unknown) =>
		Object.fromEntries(
			Object.entries(cleanColors(colors)).filter(
				([, color]) => !OLD_STANDARD.includes(color.toLowerCase())
			)
		);
	const base = {
		format: raw.orientation === 'portrait' ? 'tall' : 'wide',
		title: raw.title,
		subtitle: raw.subtitle,
		source: raw.paper,
		max: raw.maxScaleValue,
		xLabel: raw.showAxisLabels ? raw.xAxisLabel : '',
		yLabel: raw.showAxisLabels ? raw.yAxisLabel : ''
	};
	const bars = {
		...base,
		type: 'bar',
		palette: 'losses',
		table: raw.barTable,
		colors: chosen(raw.legendColors)
	};
	const lines = {
		...base,
		type: 'line',
		table: raw.lineTable,
		colors: chosen(raw.lineColors)
	};
	const [mine, theirs] = isTrend(type) ? [lines, bars] : [bars, lines];
	const open = cleanDoc({ ...mine, type });
	if (!open) return null;
	const other = isRecord(theirs.table) ? cleanDoc({ ...theirs, max: 0 }) : null;
	return { open, other: other && hasData(other) ? other : null };
}

/** Whether two tables hold the same columns, so one can bring newer figures for the other. */
export const sameColumns = (a: Table, b: Table) =>
	a.headers.length === b.headers.length &&
	a.headers.every((name, i) => name.trim().toLowerCase() === b.headers[i].trim().toLowerCase());

export const hasData = (doc: ChartDoc) => {
	const series = seriesOf(doc);
	return rowsOf({ ...doc, limit: 0 }, series).length > 0 && series.length > 0;
};
