/** Chart tool: the layout of all chart types, the shapes, their animation and the SVG file. */
import { describe, expect, test } from 'bun:test';
import { EXAMPLES } from '#lib/chart/examples.js';
import {
	collapsed,
	cut,
	morph,
	pathOf,
	type BarMark,
	type Mark,
	type Point
} from '#lib/chart/marks.js';
import {
	CHART_TYPES,
	FORMATS,
	newDoc,
	type ChartDoc,
	type Format,
	type Table
} from '#lib/chart/model.js';
import {
	dateTicks,
	layoutScene,
	niceTicks,
	spread,
	valueFormat,
	type Scene
} from '#lib/chart/scene.js';
import { sceneToSvg } from '#lib/chart/svg.js';

const WATERMARK = { corners: ['bottom-left', 'top-right'] as const, aspect: 5 };
const bars = (scene: Scene) =>
	scene.marks.filter((mark): mark is BarMark => mark.kind === 'bar' && mark.id.startsWith('v '));
const texts = (scene: Scene) =>
	scene.marks.flatMap((mark) => (mark.kind === 'text' ? [mark.text] : []));
const table = (rows: string[][], headers = ['Name', 'A', 'B']): Table => ({
	headers,
	types: headers.map((_, i) => (i ? 'number' : 'text')),
	rows
});

/** Every shape as a box, so nothing can leave the picture unnoticed. */
function boundsOf(mark: Mark): [number, number, number, number] {
	switch (mark.kind) {
		case 'bar':
			return [mark.x, mark.y, mark.x + mark.w, mark.y + mark.h];
		case 'dot':
			return [mark.x - mark.r, mark.y - mark.r, mark.x + mark.r, mark.y + mark.r];
		case 'slice':
			return [
				mark.cx - mark.outer,
				mark.cy - mark.outer,
				mark.cx + mark.outer,
				mark.cy + mark.outer
			];
		case 'text': {
			const width = mark.rotate ? 0 : mark.text.length * mark.size * 0.55;
			const left =
				mark.anchor === 'end'
					? mark.x - width
					: mark.anchor === 'middle'
						? mark.x - width / 2
						: mark.x;
			return [left, mark.y - mark.size * 0.75, left + width, mark.y];
		}
		default: {
			const points = mark.kind === 'line' ? mark.points : [...mark.upper, ...mark.lower];
			const xs = points.map(([x]) => x);
			const ys = points.map(([, y]) => y);
			return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
		}
	}
}

describe('layoutScene', () => {
	const cases = EXAMPLES.flatMap(({ id, doc }) =>
		(Object.keys(FORMATS) as Format[]).flatMap((format) =>
			CHART_TYPES.map((type) => [id, format, type, doc] as const)
		)
	);
	test('every example fits into every size and type', () => {
		for (const [id, format, type, doc] of cases) {
			const scene = layoutScene(
				newDoc({ ...doc, type, format, source: 'Source: Oryx', xLabel: 'Kind', yLabel: 'Pieces' }),
				{ watermark: WATERMARK }
			);
			expect(scene.empty).toBe(false);
			for (const mark of scene.marks) {
				const [left, top, right, bottom] = boundsOf(mark);
				const inside =
					left >= -1 && top >= -1 && right <= scene.width + 1 && bottom <= scene.height + 1;
				expect([id, format, type, mark.id, inside]).toEqual([id, format, type, mark.id, true]);
			}
			const ids = scene.marks.map((mark) => `${mark.kind} ${mark.id}`);
			expect([id, format, type, new Set(ids).size]).toEqual([id, format, type, ids.length]);
			expect(JSON.stringify(scene)).not.toContain('null,null');
			expect(scene.marks.some((mark) => mark.kind !== 'text' && pathOf(mark).includes('NaN'))).toBe(
				false
			);
		}
	});

	test('bars are as long as their values', () => {
		const scene = layoutScene(
			newDoc({
				table: table(
					[
						['x', '10', ''],
						['y', '5', '']
					],
					['N', 'A']
				)
			})
		);
		const [long, short] = bars(scene);
		expect(short.w / long.w).toBeCloseTo(0.5, 3);
		expect(long.x).toBe(short.x);
	});

	test('stacked parts follow each other and only the last one is rounded', () => {
		const scene = layoutScene(newDoc({ table: table([['x', '10', '5']]) }));
		const [first, second] = bars(scene);
		expect(second.x).toBeGreaterThan(first.x + first.w);
		expect(second.x - first.x - first.w).toBeLessThan(4);
		expect([first.end, second.end]).toEqual(['none', 'right']);
	});

	test('shares fill the same length for every row', () => {
		const scene = layoutScene(
			newDoc({
				layout: 'share',
				table: table([
					['x', '10', '10'],
					['y', '1', '3']
				])
			})
		);
		const right = bars(scene)
			.filter((mark) => mark.end === 'right')
			.map((mark) => mark.x + mark.w);
		expect(right[0]).toBeCloseTo(right[1], 3);
		expect(texts(scene)).toContain('75%');
	});

	test('losses below zero grow to the other side', () => {
		const scene = layoutScene(
			newDoc({
				table: table(
					[
						['x', '10'],
						['y', '-10']
					],
					['N', 'A']
				)
			})
		);
		const [up, down] = bars(scene);
		expect(down.x + down.w).toBeCloseTo(up.x, 3);
		expect(down.end).toBe('left');
	});

	test('a missing day breaks the line instead of dropping to zero', () => {
		const days: Table = {
			headers: ['Day', 'A'],
			types: ['date', 'number'],
			rows: [
				['2024-05-01', '1'],
				['2024-05-02', '2'],
				['2024-05-03', ''],
				['2024-05-04', '4'],
				['2024-05-05', '5']
			]
		};
		const withGap = {
			...days,
			headers: ['Day', 'A', 'B'],
			types: ['date', 'number', 'number'] as Table['types'],
			rows: days.rows.map((row) => [...row, '3'])
		};
		const scene = layoutScene(newDoc({ type: 'line', table: withGap }));
		expect(
			scene.marks.filter((mark) => mark.kind === 'line' && mark.id.startsWith('line 1'))
		).toHaveLength(2);
	});

	test('days keep their distance, whatever order they were typed in', () => {
		const days: Table = {
			headers: ['Day', 'A'],
			types: ['date', 'number'],
			rows: [
				['2024-05-11', '3'],
				['2024-05-01', '1'],
				['2024-05-02', '2']
			]
		};
		const scene = layoutScene(newDoc({ type: 'line', table: days }));
		const line = scene.marks.find((mark) => mark.id === 'line 1 0');
		const xs = line?.kind === 'line' ? line.points.map(([x]) => x) : [];
		expect((xs[2] - xs[1]) / (xs[1] - xs[0])).toBeCloseTo(9, 3);
	});

	test('figures per month are labelled with the month, not with its first day', () => {
		const rows = ['2024-11', '2024-12', '2025-01', '2025-02'].map((month, i) => [
			month,
			`${i + 1}`
		]);
		const table: Table = { headers: ['Month', 'Drones'], types: ['date', 'number'], rows };
		const scene = layoutScene(newDoc({ type: 'line', table }));
		const texts = scene.marks.flatMap((mark) => (mark.kind === 'text' ? [mark.text] : []));
		for (const label of ['Nov 2024', 'Dec', 'Jan 2025', 'Feb']) expect(texts).toContain(label);
		expect(scene.hits[1].title).toBe('December 2024');
	});
	test('a highlighted row stands out and the others step back', () => {
		const doc = newDoc({
			table: table(
				[
					['x', '10', ''],
					['y', '5', '']
				],
				['N', 'A']
			),
			focus: 'row:1'
		});
		expect(bars(layoutScene(doc)).map((mark) => mark.opacity < 1)).toEqual([true, false]);
		// A highlight that points at nothing must not dim the whole picture.
		expect(bars(layoutScene({ ...doc, focus: 'row:9' })).every((mark) => mark.opacity === 1)).toBe(
			true
		);
	});

	test('a pie never shows more than eight slices', () => {
		const rows = Array.from({ length: 14 }, (_, i) => [`Row ${i}`, String(20 - i)]);
		const scene = layoutScene(newDoc({ type: 'pie', table: table(rows, ['N', 'A']) }));
		expect(scene.marks.filter((mark) => mark.kind === 'slice')).toHaveLength(8);
		expect(texts(scene)).toContain('Other (7)');
	});

	test('previews carry no text and an empty table draws nothing', () => {
		const mini = layoutScene(newDoc(EXAMPLES[0].doc), {
			mini: true,
			size: { width: 160, height: 100 }
		});
		expect(texts(mini)).toEqual([]);
		expect(bars(mini).length).toBeGreaterThan(3);
		const empty = layoutScene(newDoc({ title: 'Soon' }));
		expect(empty.empty).toBe(true);
		expect(texts(empty)).toEqual(['Soon']);
	});

	test('the title leaves room for a watermark in the same corner', () => {
		const title = 'A very long headline that would run right through the watermark in the corner';
		const scene = layoutScene(newDoc({ ...EXAMPLES[0].doc, title }), { watermark: WATERMARK });
		const [mark] = scene.watermarks.filter(({ corner }) => corner === 'top-right');
		for (const text of scene.marks)
			if (text.kind === 'text' && text.id.startsWith('title'))
				expect(boundsOf(text)[2]).toBeLessThanOrEqual(mark.x);
	});
});

describe('scales', () => {
	test('axis steps are round and cover the range', () => {
		expect(niceTicks(0, 58, 5)).toEqual([0, 20, 40, 60]);
		expect(niceTicks(0, 1, 4)).toEqual([0, 0.25, 0.5, 0.75, 1]);
		expect(niceTicks(38000, 42000, 4)).toEqual([38000, 39000, 40000, 41000, 42000]);
		expect(niceTicks(0, 3, 6, true)).toEqual([0, 1, 2, 3]);
		expect(niceTicks(-12, 30, 5)).toEqual([-20, -10, 0, 10, 20, 30]);
	});
	test('date labels go from days to months to years', () => {
		const day = (text: string) => Date.parse(`${text}T00:00:00Z`);
		expect(dateTicks(day('2024-05-01'), day('2024-05-05'), 6)).toHaveLength(5);
		const months = dateTicks(day('2024-01-15'), day('2024-12-20'), 6);
		expect(months.every(({ unit }) => unit === 'month')).toBe(true);
		expect(new Date(months[0].time).getUTCDate()).toBe(1);
		expect(
			dateTicks(day('2014-01-01'), day('2024-01-01'), 6).every(({ unit }) => unit === 'year')
		).toBe(true);
	});
	test('labels move apart but stay inside', () => {
		const spots = spread([50, 52, 54, 300], 20, 0, 300);
		expect(spots).toEqual([50, 70, 90, 300]);
		expect(spread([295, 298, 299], 20, 0, 300)).toEqual([260, 280, 300]);
	});
	test('values follow the language and carry their unit', () => {
		const space = '\u00a0';
		expect(valueFormat(newDoc({ unit: 'km²' }), 'de', 42000)(42000)).toBe(`42.000${space}km²`);
		expect(valueFormat(newDoc({ unit: '%' }), 'en', 10)(12.5)).toBe('12.5%');
		expect(valueFormat(newDoc({ unit: '$' }), 'en', 10)(5)).toBe('$5');
	});
});

describe('shapes', () => {
	const line: Point[] = [
		[0, 0],
		[10, 10],
		[20, 0]
	];
	test('a line is cut at a share of its width', () => {
		expect(cut(line, 0.25)).toEqual([
			[0, 0],
			[5, 5]
		]);
		expect(cut(line, 1)).toBe(line);
	});

	test('the opening animation starts empty and ends exactly at the picture', () => {
		for (const { doc } of EXAMPLES) {
			const { marks } = layoutScene(newDoc(doc), { watermark: WATERMARK });
			const start = morph(null, marks, 0);
			for (const mark of start)
				if (mark.kind === 'bar' && mark.origin) expect(Math.min(mark.w, mark.h)).toBe(0);
			expect(morph(null, marks, 1)).toBe(marks);
		}
	});

	test('bars turn into columns, and new or removed ones come and go', () => {
		const doc: ChartDoc = newDoc({
			table: table(
				[
					['x', '10'],
					['y', '5']
				],
				['N', 'A']
			)
		});
		const lying = layoutScene(doc).marks;
		const upright = layoutScene({ ...doc, type: 'column' }).marks;
		const pick = (marks: Mark[]) => marks.find((mark) => mark.id === 'v 0 1') as BarMark;
		const half = pick(morph(lying, upright, 0.3));
		expect(half.w).toBeLessThan(pick(lying).w);
		expect(half.w).toBeGreaterThan(Math.min(pick(upright).w, 0));
		const more = layoutScene({
			...doc,
			table: table(
				[
					['x', '10'],
					['y', '5'],
					['z', '7']
				],
				['N', 'A']
			)
		}).marks;
		expect(morph(lying, more, 0.1).some((mark) => mark.id === 'v 2 1')).toBe(true);
		expect(morph(more, lying, 0.1).some((mark) => mark.id === 'v 2 1')).toBe(true);
		expect(morph(more, lying, 0.6).some((mark) => mark.id === 'v 2 1')).toBe(false);
	});

	test('a single slice closes the ring', () => {
		const scene = layoutScene(newDoc({ type: 'pie', table: table([['x', '10']], ['N', 'A']) }));
		const slice = scene.marks.find((mark) => mark.kind === 'slice');
		expect(slice && pathOf(slice)).toContain('A');
		expect(slice && pathOf(collapsed(slice) as typeof slice)).toBe('');
	});
});

test('the SVG file is complete and safe', () => {
	const doc = newDoc({ title: 'A < B & "C"', table: table([['<x>', '1']], ['N', 'A']) });
	const svg = sceneToSvg(layoutScene(doc, { watermark: WATERMARK }), doc.title, {
		src: 'data:image/svg+xml,x',
		opacity: 0.5
	});
	expect(svg).toStartWith('<?xml');
	expect(svg).toContain('viewBox="0 0 1280 720"');
	expect(svg).not.toContain('<x>');
	expect(svg.match(/<image /g)).toHaveLength(2);
});
