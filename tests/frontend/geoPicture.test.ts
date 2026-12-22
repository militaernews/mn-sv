import { describe, expect, test } from 'bun:test';
import { lookOf, newBoard, newItem } from '../../frontend/src/lib/geo/board.ts';
import {
	FORMATS,
	FORMAT_IDS,
	cropFor,
	layoutPicture,
	legendRows,
	type PictureInput
} from '../../frontend/src/lib/geo/picture.ts';
import type { Mark } from '../../frontend/src/lib/geo/scene.ts';

const depot = newItem('point', [[38, 48]], { symbol: 'fuel', colour: '#dc2f27' });
const front = newItem(
	'line',
	[
		[37, 48],
		[38, 49]
	],
	{ colour: '#1f6ae8' }
);
const board = newBoard([depot, { ...depot, id: 'b' }, front], {
	title: 'Attacks on fuel depots',
	subtitle: 'Night to 22 December 2026',
	legend: { [lookOf(depot)]: 'Fuel depot hit', [lookOf(front)]: 'Front line' }
});
const input = (more: Partial<PictureInput> = {}): PictureInput => ({
	w: 960,
	h: 540,
	board,
	k: 1,
	locale: 'en',
	scale: { lat: 48, zoom: 6 },
	bearing: 0,
	credit: '© OpenStreetMap contributors, OpenFreeMap',
	watermark: { aspect: 7.2, corners: ['bottom-left', 'top-right'] },
	overview: null,
	...more
});
const texts = (marks: Mark[]) => marks.flatMap((mark) => (mark.kind === 'text' ? [mark] : []));

describe('the finished picture', () => {
	test('formats keep their shape and stay inside the map', () => {
		for (const id of FORMAT_IDS) {
			const { ratio, width, height } = FORMATS[id];
			expect(width / height).toBeCloseTo(ratio, 2);
			// Video and messengers want even sizes.
			expect((width % 2) + (height % 2)).toBe(0);
			for (const [w, h] of [
				[1200, 700],
				[360, 480],
				[700, 300]
			]) {
				const crop = cropFor(id, w, h);
				expect(crop.w / crop.h).toBeCloseTo(ratio, 5);
				expect(crop.x).toBeGreaterThanOrEqual(0);
				expect(crop.y).toBeGreaterThanOrEqual(0);
				expect(crop.x + crop.w).toBeLessThanOrEqual(w);
				expect(crop.y + crop.h).toBeLessThanOrEqual(h);
			}
		}
	});

	test('looks in use get one legend line each, with the meaning they were given', () => {
		expect(legendRows(board).map((row) => row.text)).toEqual(['Fuel depot hit', 'Front line']);
		const hidden = { ...board, items: [{ ...front, hidden: true }, depot] };
		expect(legendRows(hidden)).toHaveLength(1);
		const { marks } = layoutPicture(input());
		expect(texts(marks).map((mark) => mark.text)).toEqual(
			expect.arrayContaining(['Attacks on fuel depots', 'Fuel depot hit', 'Front line'])
		);
	});

	test('nothing leaves the picture, in any format or corner', () => {
		const long = {
			...board,
			title: 'A headline that is far too long for one line of this picture '.repeat(3),
			subtitle: 'and a second one that does not know when to stop '.repeat(4)
		};
		for (const [w, h, k] of [
			[960, 540, 1],
			[336, 336, 0.62],
			[270, 480, 0.62]
		])
			for (const corners of [
				['bottom-left', 'top-right'],
				['bottom-right', 'top-left'],
				['bottom-left', 'bottom-right', 'top-left', 'top-right']
			] as const) {
				const { marks, brands } = layoutPicture(
					input({ w, h, k, board: long, watermark: { aspect: 7.2, corners: [...corners] } })
				);
				expect(brands).toHaveLength(corners.length);
				for (const box of brands) {
					expect(box.x).toBeGreaterThanOrEqual(0);
					expect(box.y + box.h).toBeLessThanOrEqual(h);
					expect(box.x + box.w).toBeLessThanOrEqual(w);
				}
				for (const { x, y, text, size, anchor } of texts(marks)) {
					const width = text.length * size * 0.55;
					const left = anchor === 'end' ? x - width : anchor === 'middle' ? x - width / 2 : x;
					expect(left).toBeGreaterThanOrEqual(0);
					expect(left + width).toBeLessThanOrEqual(w + 0.5);
					expect(y).toBeLessThanOrEqual(h);
				}
			}
	});

	test('the map maker is always credited; scale and arrow only when they are true', () => {
		const flat = texts(layoutPicture(input()).marks).map((mark) => mark.text);
		expect(flat.join(' ')).toContain('OpenStreetMap');
		expect(flat.some((text) => /^\d+ km$/.test(text))).toBe(true);
		expect(flat).not.toContain('N');
		const turned = texts(layoutPicture(input({ scale: null, bearing: 30 })).marks);
		expect(turned.some((mark) => /^\d+ km$/.test(mark.text))).toBe(false);
		expect(turned.map((mark) => mark.text)).toContain('N');
	});

	test('an empty title leaves no empty sheet behind', () => {
		const bare = layoutPicture(
			input({ board: newBoard(), watermark: null, credit: '', scale: null })
		);
		expect(bare).toEqual({ marks: [], brands: [] });
	});

	test('the overview stays in its box', () => {
		const world = [
			{
				rings: [
					[
						[-170, -80],
						[170, -80],
						[170, 80],
						[-170, 80]
					]
				] as [number, number][][]
			}
		];
		const { marks } = layoutPicture(
			input({
				board: newBoard(),
				watermark: null,
				credit: '',
				scale: null,
				overview: { world, lat: 48, lng: 38, span: 4 }
			})
		);
		const land = marks.find((mark) => mark.kind === 'path' && mark.fill === '#5d7a9c');
		const numbers = [...(land as { d: string }).d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)];
		expect(numbers.length).toBe(4);
		for (const [, x, y] of numbers) {
			expect(Number(x)).toBeGreaterThanOrEqual(960 - 8 - 118 - 0.1);
			expect(Number(x)).toBeLessThanOrEqual(952.1);
			expect(Number(y)).toBeGreaterThan(400);
			expect(Number(y)).toBeLessThan(540);
		}
	});
});
