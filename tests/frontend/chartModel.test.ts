/** Chart tool: reading tables, choosing rows and series, advice, saved and shared charts. */
import { describe, expect, test } from 'bun:test';
import { alike, contrast, PALETTES, PICTURE, readable } from '#lib/chart/colour.js';
import { EXAMPLES } from '#lib/chart/examples.js';
import { findingsOf } from '#lib/chart/findings.js';
import { begin, record, redo, undo } from '#lib/chart/history.js';
import {
	advise,
	axisOf,
	badCells,
	cleanDoc,
	detectType,
	fromVersion4,
	guessDelimiter,
	hasData,
	hiddenRows,
	newDoc,
	parseDay,
	parseNumber,
	parseTable,
	pasteInto,
	recommend,
	rowsOf,
	sameColumns,
	seriesOf,
	splitCells,
	tableText,
	type Table
} from '#lib/chart/model.js';
import { chartFromHash, decodeChart, encodeChart } from '#lib/chart/share.js';

const LOSSES: Table = {
	headers: ['Type', 'Destroyed', 'Damaged'],
	types: ['text', 'number', 'number'],
	rows: [
		['Tanks', '22', '2'],
		['AFVs', '58', '1'],
		['Radars', '0', '0'],
		['Trucks', '36', '1'],
		['Drones', '3', '']
	]
};
const TREND: Table = {
	headers: ['Date', 'Tanks', 'AFVs'],
	types: ['date', 'number', 'number'],
	rows: [
		['2024-05-10', '0', '5'],
		['2024-05-17', '5', '12'],
		['2024-05-24', '9', '']
	]
};

describe('parseNumber', () => {
	test.each([
		['1234.5', 1234.5],
		['1,234.5', 1234.5],
		['1.234,5', 1234.5],
		['1.234.567', 1234567],
		['42 000', 42000],
		['42\u202f000', 42000],
		['1.234', 1234],
		['0.234', 0.234],
		['0,5', 0.5],
		['12,75', 12.75],
		['−7', -7],
		['12 %', 12],
		['~300', 300],
		['1200 km²', 1200],
		['$5,000', 5000]
	])('reads %p', (raw, value) => expect(parseNumber(raw)).toBe(value));

	test.each(['', '-', 'W1', 'n/a', '1,23,4', '2024-05-10', 'BTR-80'])('refuses %p', (raw) =>
		expect(parseNumber(raw)).toBeNull()
	);
});

describe('parseDay', () => {
	test('reads ISO, German and slashed days and whole months', () => {
		const day = Date.UTC(2024, 4, 10);
		expect(parseDay('2024-05-10')).toBe(day);
		expect(parseDay('10.05.2024')).toBe(day);
		expect(parseDay('10.5.24')).toBe(day);
		expect(parseDay('10/05/2024')).toBe(day);
		expect(parseDay('2024-05')).toBe(Date.UTC(2024, 4, 1));
	});
	test('refuses days that do not exist', () => {
		expect(parseDay('2024-02-30')).toBeNull();
		expect(parseDay('31.04.2024')).toBeNull();
		expect(parseDay('12')).toBeNull();
	});
});

describe('tables from pasted text', () => {
	test('finds tabs, semicolons and commas', () => {
		expect(guessDelimiter('a\tb\n1,5\t2')).toBe('\t');
		expect(guessDelimiter('a;b\n1,5;2,5')).toBe(';');
		expect(guessDelimiter('a,b\n1,2')).toBe(',');
	});
	test('keeps delimiters and line breaks inside quotes', () => {
		expect(splitCells('a,"b, ""c""\nd"\n1,2', ',')).toEqual([
			['a', 'b, "c"\nd'],
			['1', '2']
		]);
	});
	test('a German file with decimal commas becomes numbers', () => {
		const table = parseTable(
			'Typ;Anteil;Datum\r\nPanzer;12,5;01.05.2024\r\nLkw;7,25;02.05.2024\r\n'
		);
		expect(table?.types).toEqual(['text', 'number', 'date']);
		expect(table?.rows).toHaveLength(2);
	});
	test('a list without a heading row keeps its first line', () => {
		const table = parseTable('Tanks\t22\nTrucks\t36');
		expect(table?.headers).toEqual(['', '']);
		expect(table?.rows).toHaveLength(2);
	});
	test('a first column of years labels the rows', () => {
		expect(parseTable('Year,Losses\n2022,10\n2023,20')?.types).toEqual(['text', 'number']);
	});
	test('text without any figures is no chart', () => {
		expect(parseTable('just a sentence')).toBeNull();
		expect(parseTable('a,b\nc,d')).toBeNull();
	});
	test('copied cells land where the cursor is and widen the table', () => {
		const table = pasteInto(LOSSES, '7\t8\t9\n10\t11\t12', 4, 1);
		expect(table.headers).toEqual(['Type', 'Destroyed', 'Damaged', '']);
		expect(table.types[3]).toBe('number');
		expect(table.rows[4]).toEqual(['Drones', '7', '8', '9']);
		expect(table.rows[5]).toEqual(['', '10', '11', '12']);
		expect(LOSSES.rows).toHaveLength(5);
	});
	test('writes the table back for a spreadsheet', () => {
		const text = tableText(LOSSES);
		expect(text.split('\n')[1]).toBe('Tanks\t22\t2');
		expect(parseTable(text)?.rows).toEqual(LOSSES.rows);
	});
	test('detects column types', () => {
		expect(detectType(['1', '2,5', ''])).toBe('number');
		expect(detectType(['2024-05-10', '2024-05-11'])).toBe('date');
		expect(detectType(['1', 'two'])).toBe('text');
	});
});

describe('rows and series', () => {
	test('a total column is not counted twice', () => {
		const table: Table = {
			headers: ['Type', 'Destroyed', 'Damaged', 'Total'],
			types: ['text', 'number', 'number', 'number'],
			rows: [['Tanks', '1', '2', '3']]
		};
		expect(seriesOf(newDoc({ table })).map((one) => one.name)).toEqual(['Destroyed', 'Damaged']);
	});
	test('empty rows step aside, but a zero stays on a time axis', () => {
		const bars = newDoc({ table: LOSSES });
		expect(rowsOf(bars, seriesOf(bars)).map((row) => row.name)).not.toContain('Radars');
		expect(hiddenRows(bars)).toBe(1);
		const lines = newDoc({ type: 'line', table: TREND });
		expect(rowsOf(lines, seriesOf(lines))).toHaveLength(3);
	});
	test('an empty cell is unknown, not zero', () => {
		const doc = newDoc({ type: 'line', table: TREND });
		expect(rowsOf(doc, seriesOf(doc))[2].values).toEqual([9, null]);
	});
	test('sorts by size and by name', () => {
		const names = (order: 'largest' | 'name') => {
			const doc = newDoc({ table: LOSSES, order });
			return rowsOf(doc, seriesOf(doc)).map((row) => row.name);
		};
		expect(names('largest')).toEqual(['AFVs', 'Trucks', 'Tanks', 'Drones']);
		expect(names('name')).toEqual(['AFVs', 'Drones', 'Tanks', 'Trucks']);
	});
	test('a limit adds up the rest and puts it last', () => {
		const doc = newDoc({ table: LOSSES, limit: 2, order: 'largest' });
		const rows = rowsOf(doc, seriesOf(doc));
		expect(rows.map((row) => row.name)).toEqual(['AFVs', 'Trucks', 'Other (2)']);
		expect(rows[2].total).toBe(27);
	});
	test('own colours win over the set', () => {
		const doc = newDoc({ table: LOSSES, colors: { Damaged: '#123456' } });
		expect(seriesOf(doc).map((one) => one.color)).toEqual([PALETTES.clear[0], '#123456']);
	});
	test('knows a time axis', () => {
		expect(axisOf(TREND)).toBe('date');
		expect(axisOf(LOSSES)).toBe('text');
	});
});

describe('advice', () => {
	const ids = (doc: Parameters<typeof newDoc>[0]) =>
		advise(newDoc({ title: 'T', source: 'S', ...doc })).map((item) => item.id);

	test('recommends lines over time and bars for categories', () => {
		expect(recommend(TREND)[0]).toBe('line');
		expect(
			recommend({ ...LOSSES, rows: LOSSES.rows.map(([n, a, b]) => [`${n} and more`, a, b]) })[0]
		).toBe('bar');
	});
	test('a clean chart gets no advice', () => expect(ids({ table: LOSSES })).toEqual([]));
	test('points out a type that hides the message', () => {
		expect(ids({ table: TREND, type: 'pie' })).toContain('betterType');
		expect(ids({ table: LOSSES, type: 'line' })).toContain('betterType');
	});
	test('counts cells that are no numbers', () => {
		const table = { ...LOSSES, rows: [...LOSSES.rows, ['Ships', 'many', '1']] };
		expect(badCells(table)).toEqual([[5, 1]]);
		expect(ids({ table })).toEqual(['notNumbers']);
	});
	test('too many slices are folded with one tap', () => {
		const table = {
			...LOSSES,
			rows: Array.from({ length: 10 }, (_, i) => [`Row ${i}`, String(i + 1), ''])
		};
		const doc = newDoc({ table, type: 'pie', title: 'T', source: 'S' });
		const [advice] = advise(doc);
		expect(advice.id).toBe('manySlices');
		const fixed = { ...doc, ...advice.fix };
		expect(advise(fixed)).toEqual([]);
	});
	test('warns about own colours that vanish or look the same', () => {
		expect(ids({ table: LOSSES, colors: { Destroyed: '#0a1a30' } })).toContain('faint');
		expect(ids({ table: LOSSES, colors: { Destroyed: '#e24d8b', Damaged: '#00a888' } })).toContain(
			'alike'
		);
	});
	test('asks for a title and a source last', () => {
		expect(ids({ table: LOSSES, title: '', source: '' })).toEqual(['noTitle', 'noSource']);
	});
});

describe('colours', () => {
	test('every set stands out from the background and keeps neighbours apart', () => {
		for (const [id, palette] of Object.entries(PALETTES)) {
			for (const color of palette) expect(readable(color)).toBe(true);
			for (let i = 1; i < palette.length; i++)
				expect([id, i, alike(palette[i - 1], palette[i])]).toEqual([id, i, false]);
		}
	});
	test('contrast follows WCAG', () => {
		expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 5);
		expect(contrast(PICTURE.ink, PICTURE.background)).toBeGreaterThan(12);
		expect(contrast(PICTURE.muted, PICTURE.background)).toBeGreaterThan(4.5);
	});
});

describe('findings', () => {
	test('names the leader, the distance and the sum', () => {
		expect(findingsOf(newDoc({ table: LOSSES }))).toEqual([
			{ id: 'leader', name: 'AFVs', value: 59, share: 59 / 123 },
			{ id: 'lead', name: 'AFVs', other: 'Trucks', times: 1.6 },
			{ id: 'sum', value: 123, count: 4 }
		]);
	});
	test('tells how a series moved', () => {
		const table = { ...TREND, rows: [...TREND.rows, ['2024-05-31', '4', '25']] };
		expect(findingsOf(newDoc({ table, type: 'line' }))).toEqual([
			{ id: 'change', name: 'AFVs', from: 5, to: 25, share: 4 }
		]);
	});
	test('says nothing about an empty table', () => expect(findingsOf(newDoc())).toEqual([]));
});

describe('undo and redo', () => {
	test('goes back and forth, and a new change ends the way forth', () => {
		let history = begin('a');
		history = record(history, 'b');
		history = record(history, 'c');
		history = undo(history);
		expect(history.present).toBe('b');
		expect(redo(history).present).toBe('c');
		history = record(history, 'd');
		expect(redo(history).present).toBe('d');
		expect(undo(undo(undo(history))).present).toBe('a');
	});
	test('typing a word is one step, a pause starts the next', () => {
		let history = begin('');
		history = record(history, 'T', 'title', 1000);
		history = record(history, 'Ti', 'title', 1200);
		history = record(history, 'Tit', 'title', 1400);
		expect(undo(history).present).toBe('');
		history = record(history, 'Title', 'title', 5000);
		expect(undo(history).present).toBe('Tit');
	});
});

describe('saved and shared charts', () => {
	test('a link brings back the same chart', async () => {
		const doc = newDoc({ title: 'Verluste „Süd“ 🛰', table: LOSSES, unit: '%', focus: 'row:1' });
		const code = await encodeChart(doc);
		expect(code).toMatch(/^[\w-]+$/);
		expect(chartFromHash(`#c=${code}`)).toBe(code);
		expect(await decodeChart(code)).toEqual(doc);
	});
	test('damaged links are refused', async () => {
		expect(await decodeChart('abc')).toBeNull();
		expect(chartFromHash('#title')).toBeNull();
	});
	test('foreign data is trimmed to what can be drawn', () => {
		expect(cleanDoc('text')).toBeNull();
		const doc = cleanDoc({
			type: 'radar',
			title: { a: 1 },
			max: -4,
			colors: { A: 'red', B: '#ff0000' },
			table: { headers: ['a', 'b'], rows: [['x', 1], 'broken'] }
		});
		expect(doc).toMatchObject({ type: 'bar', title: '', max: 0, colors: { B: '#ff0000' } });
		expect(doc?.table).toEqual({
			headers: ['a', 'b'],
			types: ['text', 'number'],
			rows: [['x', '1']]
		});
	});
	test('charts from the old tool keep both tables', () => {
		const old = {
			title: 'Losses',
			subtitle: 'June',
			paper: 'Oryx',
			maxScaleValue: 50,
			showAxisLabels: false,
			xAxisLabel: 'hidden',
			chartMode: 'column',
			orientation: 'portrait',
			barTable: { headers: ['T', 'D'], colTypes: ['text', 'number'], rows: [['Tanks', '9']] },
			lineTable: { headers: ['D', 'T'], colTypes: ['date', 'number'], rows: [['2024-05-10', '2']] },
			legendColors: { D: '#123abc', E: '#ff0000' }
		};
		const both = fromVersion4(old);
		expect(both?.open).toMatchObject({
			type: 'column',
			format: 'tall',
			title: 'Losses',
			source: 'Oryx',
			max: 50,
			xLabel: '',
			// The old standard red makes way for the new set.
			palette: 'losses',
			colors: { D: '#123abc' }
		});
		expect(both?.open.table.rows).toEqual([['Tanks', '9']]);
		expect(both?.other).toMatchObject({ type: 'line', max: 0 });
		expect(fromVersion4({ ...old, lineTable: undefined })?.other).toBeNull();
		expect(fromVersion4(null)).toBeNull();
	});
	test('newer figures are told from a different table by their columns', () => {
		const newer = {
			...LOSSES,
			headers: ['type ', 'Destroyed', 'damaged'],
			rows: [['Tanks', '30', '4']]
		};
		expect(sameColumns(LOSSES, newer)).toBe(true);
		expect(sameColumns(LOSSES, TREND)).toBe(false);
		expect(sameColumns(LOSSES, { ...LOSSES, headers: LOSSES.headers.slice(0, 2) })).toBe(false);
	});
	test('every example can be drawn', () => {
		for (const { doc } of EXAMPLES) expect(hasData(newDoc(doc))).toBe(true);
		expect(hasData(newDoc())).toBe(false);
	});
});
