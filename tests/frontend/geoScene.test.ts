import { describe, expect, test } from 'bun:test';
import { COLOURS, newItem, type Item } from '../../frontend/src/lib/geo/board.ts';
import {
	arrowShape,
	drawItems,
	iconPath,
	inkOn,
	smooth,
	type Box,
	type Dot,
	type Mark,
	type Project
} from '../../frontend/src/lib/geo/scene.ts';

/** One degree is a hundred pixels, north is up. */
const project: Project = ([lng, lat]) => [lng * 100, -lat * 100];
const draw = (items: Item[], more = {}) => drawItems(items, { project, locale: 'en', ...more });
const texts = (marks: Mark[]) => marks.flatMap((mark) => (mark.kind === 'text' ? [mark.text] : []));
const cover = (a: Box, b: Box) =>
	a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('items on the screen', () => {
	test('areas lie below lines and lines below points; hidden ones are missing', () => {
		const drawn = draw([
			newItem('point', [[1, 1]]),
			newItem('area', [
				[0, 0],
				[1, 0],
				[1, 1]
			]),
			newItem(
				'line',
				[
					[0, 0],
					[1, 1]
				],
				{ hidden: true }
			),
			newItem('arrow', [
				[0, 0],
				[1, 1]
			]),
			newItem('circle', [[0, 0]])
		]);
		expect(drawn.map(({ item }) => item.kind)).toEqual(['area', 'circle', 'arrow', 'point']);
	});

	test('an item that cannot be seen from here is left out', () => {
		const behind: Project = ([lng, lat]) => (lng > 5 ? null : [lng, lat]);
		const items = [
			newItem('point', [[1, 1]]),
			newItem('line', [
				[1, 1],
				[9, 1]
			])
		];
		expect(drawItems(items, { project: behind, locale: 'en' })).toHaveLength(1);
	});

	test('a point without words has no sign; name, note and size are lines on it', () => {
		const [bare] = draw([newItem('point', [[0, 0]])]);
		expect(bare.plate).toBeNull();
		const [named] = draw([newItem('point', [[0, 0]], { name: 'Depot', note: 'Hit at 02:10' })]);
		expect(texts(named.marks)).toEqual(['Depot', 'Hit at 02:10']);
		const [range] = draw([newItem('circle', [[0, 0]], { radius: 84_000, name: 'GMLRS' })]);
		expect(texts(range.marks)).toEqual(['GMLRS', '84 km']);
		const [area] = draw([
			newItem('area', [
				[0, 0],
				[1, 0],
				[1, 1],
				[0, 1]
			])
		]);
		expect(texts(area.marks)[0]).toEndWith('km²');
	});

	test('a label stays in the part that can be seen, unless its point is outside', () => {
		const within: Box = { x: 0, y: -100, w: 300, h: 200 };
		const plate = (lng: number) =>
			draw([newItem('point', [[lng, 0]], { name: 'Kostiantynivka' })], { within })[0].plate!;
		expect(plate(1).x).toBeGreaterThan(100);
		const right = plate(2.8);
		expect(right.x + right.w).toBeLessThan(280);
		expect(plate(3.2).x).toBeGreaterThan(320);
	});

	test('neighbouring signs move apart', () => {
		const drawn = draw([
			newItem('point', [[0, 0]], { name: 'First place' }),
			newItem('point', [[0.7, 0]], { name: 'Second place' }),
			newItem('point', [[1.4, 0]], { name: 'Third place' })
		]);
		const plates = drawn.map(({ plate }) => plate!);
		for (let i = 0; i < plates.length; i++)
			for (let j = i + 1; j < plates.length; j++) expect(cover(plates[i], plates[j])).toBe(false);
	});

	test('the sign of a circle makes room for a point on its rim', () => {
		const range = newItem('circle', [[0, 0]], { radius: 110_000 });
		const middle = (items: Item[]) => {
			const { x, y, w, h } = draw(items).find(({ item }) => item === range)!.plate!;
			return [x + w / 2, y + h / 2];
		};
		expect(middle([range])[1]).toBeCloseTo(-98.9, 0);
		const crowded = middle([range, newItem('point', [[0, 1]])]);
		expect(crowded[0]).toBeCloseTo(0, 5);
		expect(crowded[1]).toBeCloseTo(98.9, 0);
	});

	test('a sign moved off a circle is tied to the rim, one inside is not', () => {
		const tie = (label: [number, number] | null) =>
			draw([newItem('circle', [[0, 0]], { radius: 110_000, label })])[0].marks;
		const plain = tie(null).length;
		// Measured from the top of the circle, a hundred pixels above its middle.
		expect(tie([0, 60])).toHaveLength(plain);
		const far = tie([200, 98.9]);
		expect(far).toHaveLength(plain + 2);
		expect(far.some((mark) => mark.kind === 'path' && mark.d.startsWith('M98.9 0L'))).toBe(true);
	});

	test('a sign moved by hand stays there and is tied to its place', () => {
		const [near] = draw([newItem('point', [[0, 0]], { name: 'A' })]);
		const [far] = draw([newItem('point', [[0, 0]], { name: 'A', label: [120, -80] })]);
		expect(far.plate!.x + far.plate!.w / 2).toBeCloseTo(120, 5);
		expect(far.plate!.y + far.plate!.h / 2).toBeCloseTo(-80, 5);
		expect(far.marks.length).toBe(near.marks.length + 2);
	});

	test('long names wrap and end in dots instead of running off', () => {
		const name = 'A very long headline that nobody would ever want to read on a map '.repeat(3);
		const [{ marks, plate }] = draw([newItem('point', [[0, 0]], { name })]);
		expect(texts(marks)).toHaveLength(3);
		expect(texts(marks)[2]).toEndWith('…');
		expect(plate!.w).toBeLessThanOrEqual(226);
	});

	test('twice the size is twice as large everywhere', () => {
		const item = newItem('point', [[0, 0]], { name: 'Depot' });
		const [[one], [two]] = [draw([item]), draw([item], { k: 2 })];
		expect(two.plate!.w).toBeCloseTo(one.plate!.w * 2, 5);
		expect(two.plate!.x).toBeCloseTo(one.plate!.x * 2, 5);
	});

	test('check marks only show while working', () => {
		const item = newItem('point', [[0, 0]], { done: true });
		expect(draw([item], { working: true })[0].marks.length).toBe(draw([item])[0].marks.length + 2);
	});

	test('no shape contains broken numbers', () => {
		const same: [number, number] = [1, 1];
		const drawn = draw([
			newItem('line', [same, same], { dashed: true }),
			newItem('arrow', [same, same]),
			newItem('area', [same, same, same], { name: 'x' }),
			newItem('circle', [same], { radius: 1 }),
			newItem('point', [same], { symbol: 'burst', label: [0, 0], name: 'x' })
		]);
		expect(drawn).toHaveLength(5);
		expect(JSON.stringify(drawn)).not.toMatch(/NaN|Infinity|null,"n/);
	});
});

describe('shapes', () => {
	test('the arrow ends exactly on its last point and is widest at the head', () => {
		const shape = arrowShape([
			[0, 0],
			[100, 0]
		]);
		const tip = shape[Math.floor(shape.length / 2)];
		expect(tip).toEqual([100, 0]);
		const width = Math.max(...shape.map(([, y]) => Math.abs(y)));
		expect(width).toBeCloseTo(14, 5);
		expect(Math.abs(shape[0][1])).toBeLessThan(4);
		expect(
			arrowShape([
				[5, 5],
				[5, 5]
			])
		).toEqual([]);
	});

	test('a soft course goes through every point', () => {
		const dots: Dot[] = [
			[0, 0],
			[50, 40],
			[100, 0],
			[150, 60]
		];
		const course = smooth(dots);
		for (const [x, y] of dots)
			expect(course.some((dot) => Math.hypot(dot[0] - x, dot[1] - y) < 1e-6)).toBe(true);
	});

	test('text stays readable on every colour of the set', () => {
		const light = (hex: string) => {
			const part = (at: number) => {
				const value = parseInt(hex.slice(at, at + 2), 16) / 255;
				return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
			};
			return 0.2126 * part(1) + 0.7152 * part(3) + 0.0722 * part(5);
		};
		for (const colour of COLOURS) {
			const [a, b] = [light(colour), light(inkOn(colour))].sort((x, y) => y - x);
			expect((a + 0.05) / (b + 0.05)).toBeGreaterThan(4.5);
		}
	});

	test('icons become one path', () => {
		const svg =
			'<svg><g stroke-width="2"><path d="m3 3l4 4"/><circle cx="12" cy="12" r="3"/><rect width="4" height="2" x="1" y="2" rx="1"/><path d="M1 1h2" /></g></svg>';
		const path = iconPath(svg);
		expect(path).toStartWith('M0 0m3 3l4 4M9 12a3 3');
		expect(path).toEndWith('M1 1h2');
		expect(path).not.toContain('NaN');
	});
});
