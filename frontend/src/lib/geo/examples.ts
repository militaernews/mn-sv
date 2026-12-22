/** Ready maps to start from: they show what the tool can do. Unit-tested in
 *  `tests/frontend/geoPanels.test.ts`. */
import { newBoard, newItem, type Board } from './board.js';
import type { LngLat } from './measure.js';
import { word, type Words } from './words.js';

export interface Example {
	id: string;
	name: Words;
	board: (lang: string) => Board;
}

/** Middle of the runway, from OpenStreetMap. */
const AIRFIELDS: [Words, LngLat][] = [
	[{ en: 'Saky', de: 'Saky', uk: 'Саки' }, [33.5934, 45.0909]],
	[{ en: 'Dzhankoi', de: 'Dschankoj', uk: 'Джанкой' }, [34.4165, 45.6989]],
	[{ en: 'Hvardiiske', de: 'Hwardijske', uk: 'Гвардійське' }, [33.978, 45.1155]],
	[{ en: 'Belbek', de: 'Belbek', uk: 'Бельбек' }, [33.567, 44.6866]]
];
const KHARKIV: LngLat = [36.231, 49.9923];
const RINGS: [number, string][] = [
	[100_000, '#ffcc00'],
	[60_000, '#ff8a1f'],
	[30_000, '#dc2f27']
];

const airfields: Words = {
	en: 'Airfields in Crimea',
	de: 'Flugplätze auf der Krim',
	uk: 'Аеродроми в Криму'
};
const rings: Words = {
	en: 'Distances from Kharkiv',
	de: 'Entfernungen von Charkiw',
	uk: 'Відстані від Харкова'
};

export const EXAMPLES: Example[] = [
	{
		id: 'airfields',
		name: airfields,
		board: (lang) =>
			newBoard(
				AIRFIELDS.map(([name, at]) =>
					newItem('point', [at], { name: word(name, lang), symbol: 'plane', colour: '#ff8a1f' })
				),
				{ title: word(airfields, lang) }
			)
	},
	{
		id: 'rings',
		name: rings,
		board: (lang) =>
			newBoard(
				[
					...RINGS.map(([radius, colour]) =>
						newItem('circle', [KHARKIV], { radius, colour, dashed: true })
					),
					newItem('point', [KHARKIV], {
						name: word({ en: 'Kharkiv', de: 'Charkiw', uk: 'Харків' }, lang),
						symbol: 'dot',
						colour: '#ffffff'
					})
				],
				{ title: word(rings, lang) }
			)
	}
];
