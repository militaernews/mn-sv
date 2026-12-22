/** The drawn world behind the Intel map. */
import { describe, expect, test } from 'bun:test';
import { isCountryCode } from '#lib/newsmix/regions.js';
import {
	HEIGHT,
	LANDS,
	VIEWS,
	WHOLE,
	WIDTH,
	frame,
	nearby,
	nearest,
	project,
	roomy,
	surroundings,
	viewBox,
	zoomed,
	type Box
} from '#lib/intel/lands.js';
import { WORLD } from '#lib/intel/world.js';

const inside = (point: [number, number], ring: [number, number][]) => {
	let odd = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [[x0, y0], [x1, y1]] = [ring[i], ring[j]];
		if (y0 > point[1] !== y1 > point[1])
			if (point[0] < ((x1 - x0) * (point[1] - y0)) / (y1 - y0) + x0) odd = !odd;
	}
	return odd;
};
const at = (lng: number, lat: number) =>
	WORLD.filter(({ rings }) => rings.some((ring) => inside([lng, lat], ring))).map(
		({ code }) => code
	);
const holds = (box: Box, [x, y]: [number, number]) =>
	x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;

describe('outlines', () => {
	test('every outline belongs to exactly one known country', () => {
		const codes = WORLD.map(({ code }) => code);
		expect(new Set(codes).size).toBe(codes.length);
		expect(codes.filter((code) => !isCountryCode(code))).toEqual([]);
		for (const { rings } of WORLD) for (const ring of rings) expect(ring.at(-1)).toEqual(ring[0]);
	});

	test('places lie in the right country', () => {
		expect(at(13.4, 52.5)).toEqual(['DE']);
		expect(at(32.85, 39.93)).toEqual(['TR']);
		expect(at(18.4, 43.86)).toEqual(['BA']);
		expect(at(31.6, 4.85)).toEqual(['SS']);
	});

	test('borders are the recognised ones', () => {
		// Simferopol and Sevastopol, North Nicosia, Hargeisa.
		expect(at(34.1, 44.95)).toEqual(['UA']);
		expect(at(33.6, 44.6)).toEqual(['UA']);
		expect(at(33.4, 35.25)).toEqual(['CY']);
		expect(at(44.06, 9.56)).toEqual(['SO']);
	});
});

describe('projection', () => {
	test('puts the middle of the world in the middle and keeps areas comparable', () => {
		expect(project(0, 0)[0]).toBeCloseTo(WIDTH / 2, 6);
		expect(project(-180, 0)[0]).toBeCloseTo(0, 6);
		expect(project(180, 0)[0]).toBeCloseTo(WIDTH, 6);
		// A cell of ten by one degree covers less ground further north, in this proportion.
		const cell = (lat: number) => {
			const [x0, y0] = project(-5, lat);
			const [x1] = project(5, lat);
			const [, y1] = project(0, lat + 1);
			return (x1 - x0) * (y0 - y1);
		};
		expect(cell(60) / cell(0)).toBeCloseTo(Math.cos((60.25 * Math.PI) / 180), 1);
	});

	test('all countries lie on the map', () => {
		for (const { code, centre } of LANDS.values()) {
			if (!holds(WHOLE, centre)) throw new Error(`${code} is off the map`);
		}
		expect(HEIGHT).toBeGreaterThan(400);
		expect(HEIGHT).toBeLessThan(520);
	});
});

describe('countries', () => {
	const near = (code: string) => LANDS.get(code)!.neighbours.toSorted().join(' ');
	test('know their neighbours', () => {
		expect(near('DE')).toBe('AT BE CH CZ DK FR LU NL PL');
		expect(near('UA')).toBe('BY HU MD PL RO RU SK');
		expect(near('IS')).toBe('');
		expect(near('CY')).toBe('');
	});

	test('are shown without their territories overseas', () => {
		const [x] = project(-30, 45);
		expect(LANDS.get('FR')!.box.x).toBeGreaterThan(x);
		// Alaska is close to the rest of the United States, Hawaii is not.
		expect(holds(LANDS.get('US')!.box, project(-150, 65))).toBe(true);
		expect(holds(LANDS.get('US')!.box, project(-155.5, 19.6))).toBe(false);
		expect(holds(LANDS.get('JP')!.box, project(142.8, 43.4))).toBe(true);
		expect(holds(LANDS.get('JP')!.box, project(131, 32.5))).toBe(true);
	});

	test('of an island include the closest countries across the sea', () => {
		expect(nearby('DE')).toEqual(LANDS.get('DE')!.neighbours);
		// Only one land border, so the closest across the sea follow.
		expect(nearby('GB')[0]).toBe('IE');
		expect(nearby('GB')).toContain('FR');
		expect(nearby('MT')).toContain('IT');
		expect(nearby('CY')).toContain('LB');
		expect(nearby('XX')).toEqual([]);
	});

	test('come with everything around them', () => {
		const around = surroundings('LU', 0.62)!;
		const codes = around.lands.map(({ code }) => code);
		for (const code of ['LU', 'DE', 'FR', 'BE', 'NL']) expect(codes).toContain(code);
		expect(codes).not.toContain('US');
		expect(around.box.h / around.box.w).toBeCloseTo(0.62, 6);
		// A flag for the neighbours, none for the country itself.
		expect(around.lands.find(({ code }) => code === 'BE')?.flag).toBe(true);
		expect(around.lands.find(({ code }) => code === 'LU')?.flag).toBe(false);
		// Small enough to be sent with the page.
		for (const code of ['LU', 'RU', 'CA'])
			expect(JSON.stringify(surroundings(code, 0.62)).length).toBeLessThan(55_000);
		expect(surroundings('XX', 0.62)).toBeNull();
	});

	test('are drawn with steps that add up to the outline', () => {
		const { path, rings } = LANDS.get('LU')!;
		const [start, steps] = path.slice(1, -1).split('l');
		const numbers = (text: string) => text.match(/-?(\d+\.?\d*|\.\d+)/g)!.map(Number);
		let [x, y] = numbers(start);
		const at = [[x, y]];
		const flat = numbers(steps);
		for (let i = 0; i < flat.length; i += 2) at.push([(x += flat[i]), (y += flat[i + 1])]);
		expect(at).toHaveLength(rings[0].length);
		at.forEach(([px, py], i) => {
			expect(Math.abs(px - rings[0][i][0])).toBeLessThan(0.051);
			expect(Math.abs(py - rings[0][i][1])).toBeLessThan(0.051);
		});
	});

	test('small states are dots', () => {
		expect(LANDS.get('MT')?.path).toBe('');
		expect(LANDS.get('SG')?.centre[0]).toBeGreaterThan(700);
	});

	test('are found by the closest middle', () => {
		const [x, y] = LANDS.get('MT')!.centre;
		expect(nearest(x + 2, y, 8)).toBe('MT');
		expect(nearest(x + 2, y, 8, (code) => code !== 'MT')).not.toBe('MT');
		expect(nearest(5, HEIGHT - 5, 8)).toBeNull();
	});
});

describe('views', () => {
	test('show the countries they are named after', () => {
		const shows = (id: (typeof VIEWS)[number], codes: string) => {
			for (const code of codes.split(' '))
				if (!holds(viewBox(id), LANDS.get(code)!.centre)) throw new Error(`${id} without ${code}`);
		};
		shows('europe', 'PT GB NO FI UA TR GR DE');
		shows('mideast', 'EG TR IR YE OM SY IL');
		shows('asia', 'IN CN JP KR ID PH MN');
		shows('africa', 'MA EG ZA SO SN NG');
		shows('americas', 'US MX BR AR CL CO');
		expect(viewBox('world')).toEqual(WHOLE);
	});

	test('keep some room around a country', () => {
		const lux = roomy(LANDS.get('LU')!.box);
		expect(lux.w).toBe(60);
		const big = LANDS.get('BR')!.box;
		expect(roomy(big).w).toBeCloseTo(big.w * 1.5, 6);
	});
});

describe('cut-outs', () => {
	test('have the proportions of the screen and stay on the map', () => {
		const tall = frame(WHOLE, 0.8);
		expect(tall).toEqual({ x: 0, y: (HEIGHT - 800) / 2, w: 1000, h: 800 });
		const corner = frame({ x: 980, y: -40, w: 60, h: 60 }, 0.5);
		expect(corner.h / corner.w).toBeCloseTo(0.5, 6);
		expect(corner.x + corner.w).toBeCloseTo(WIDTH, 6);
		expect(corner.y).toBe(0);
		// Not closer than the outlines allow.
		expect(frame({ x: 500, y: 200, w: 1, h: 1 }, 0.5).w).toBeGreaterThan(50);
	});

	test('grow around the place under the pointer', () => {
		const box = frame({ x: 300, y: 100, w: 400, h: 200 }, 0.5);
		const next = zoomed(box, 2, 400, 150, 0.5);
		expect(next.w).toBeCloseTo(200, 6);
		expect((400 - next.x) / next.w).toBeCloseTo((400 - box.x) / box.w, 6);
		expect((150 - next.y) / next.h).toBeCloseTo((150 - box.y) / box.h, 6);
		expect(zoomed(box, 0.01, 400, 150, 0.5)).toEqual(frame(WHOLE, 0.5));
	});
});
