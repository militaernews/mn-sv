/** The icons on the signs as path data, for the page and the exported picture alike. */
import bomb from '~icons/lucide/bomb?raw';
import building from '~icons/lucide/building-2?raw';
import camera from '~icons/lucide/camera?raw';
import drone from '~icons/lucide/drone?raw';
import factory from '~icons/lucide/factory?raw';
import flag from '~icons/lucide/flag?raw';
import flame from '~icons/lucide/flame?raw';
import fuel from '~icons/lucide/fuel?raw';
import helicopter from '~icons/lucide/helicopter?raw';
import hospital from '~icons/lucide/hospital?raw';
import plane from '~icons/lucide/plane?raw';
import power from '~icons/lucide/zap?raw';
import question from '~icons/lucide/circle-question-mark?raw';
import radar from '~icons/lucide/radar?raw';
import radiation from '~icons/lucide/radiation?raw';
import rocket from '~icons/lucide/rocket?raw';
import shield from '~icons/lucide/shield?raw';
import ship from '~icons/lucide/ship?raw';
import swords from '~icons/lucide/swords?raw';
import target from '~icons/lucide/crosshair?raw';
import tent from '~icons/lucide/tent?raw';
import train from '~icons/lucide/train-front?raw';
import truck from '~icons/lucide/truck?raw';
import type { SymbolId } from './board.js';
import { iconPath } from './scene.js';

const RAW: Partial<Record<SymbolId, string>> = {
	bomb,
	building,
	camera,
	drone,
	factory,
	flag,
	flame,
	fuel,
	helicopter,
	hospital,
	plane,
	power,
	question,
	radar,
	radiation,
	rocket,
	shield,
	ship,
	swords,
	target,
	tent,
	train,
	truck
};

export const ICONS: Partial<Record<SymbolId, string>> = {
	...Object.fromEntries(
		Object.entries(RAW).map(([symbol, svg]) => [symbol, iconPath(svg as string)])
	),
	// Lucide has neither a tank nor a bridge.
	tank: 'M5.5 14.5h11a2.5 2.5 0 0 1 0 5h-11a2.5 2.5 0 0 1 0-5ZM5 14.5l1-3h9l1.5 3M8 11.5v-3h5l1 3M13 9.5h8',
	bridge:
		'M2 17h20M6 17V6M18 17V6M2 12c2.4 0 4-3 4-6c0 4.5 2.5 8 6 8s6-3.5 6-8c0 3 1.6 6 4 6M9.5 17v-4M14.5 17v-4'
};
