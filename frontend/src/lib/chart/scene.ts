/**
 * Lays a chart document out as a list of shapes (see `marks.ts`): title block, legend,
 * plot, source and room for the watermark, in one of the fixed picture sizes. Pure, so the
 * same code draws the page, the exported picture, the small previews and the unit tests.
 */
import { MUTED_SERIES, PALETTES, PICTURE, heat, inkOn } from './colour.js';
import {
	FORMATS,
	PLAIN_NAMES,
	axisOf,
	axisValue,
	daysBetween,
	isTrend,
	rowsOf,
	seriesOf,
	type ChartDoc,
	type Naming,
	type Row,
	type Series
} from './model.js';
import type { Family, Mark, Point } from './marks.js';

export type Measure = (text: string, size: number, weight: number, family: Family) => number;

/** Good enough without a canvas: on the server, in tests and for the small previews. */
export const roughMeasure: Measure = (text, size) => text.length * size * 0.55;

export type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface SceneOptions {
	measure?: Measure;
	locale?: string;
	names?: Naming;
	/** Corners the watermark takes, and its width divided by its height. */
	watermark?: { corners: readonly Corner[]; aspect: number } | null;
	/** Shapes only, without any text, for thumbnails. */
	mini?: boolean;
	size?: { width: number; height: number };
}

export interface HitLine {
	name: string;
	value: string;
	color: string;
	/** What a click on this value brings to the front. */
	focus: string;
	/** Height of the value in the plot, to find the line nearest to the pointer. */
	y?: number;
}

/** An area that answers to the pointer and names what it shows. */
export interface Hit {
	id: string;
	x: number;
	y: number;
	w: number;
	h: number;
	title: string;
	lines: HitLine[];
	/** Where the tooltip points at. */
	at: Point;
	/** What a click brings to the front; without it the value nearest to the pointer. */
	focus?: string;
	/** A vertical line marks the day or step under the pointer. */
	crosshair?: boolean;
	/** Outline to follow instead of the box, for the slices of a pie. */
	markId?: string;
}

export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface Scene {
	width: number;
	height: number;
	marks: Mark[];
	hits: Hit[];
	watermarks: (Box & { corner: Corner })[];
	plot: Box;
	empty: boolean;
}

const TYPE_SIZES = {
	wide: { pad: 48, title: 52, subtitle: 28, label: 26, small: 21, brand: 32 },
	square: { pad: 52, title: 58, subtitle: 32, label: 30, small: 24, brand: 36 },
	tall: { pad: 56, title: 62, subtitle: 34, label: 32, small: 25, brand: 38 }
};

/** Height of the letters above the baseline, as a share of the font size. */
const CAP = 0.72;

// ── Scales and labels ───────────────────────────────────────────────────────

/** Round axis steps that cover the range, at most `count` intervals. */
export function niceTicks(min: number, max: number, count = 5, whole = false): number[] {
	const span = max - min || Math.abs(max) || 1;
	const power = 10 ** Math.floor(Math.log10(span / count));
	let step = 10 * power;
	for (const factor of [1, 2, 2.5, 5])
		if (span / (factor * power) <= count + 1e-9) {
			step = factor * power;
			break;
		}
	if (whole) step = Math.max(1, Math.ceil(step));
	const first = Math.floor(min / step + 1e-9);
	const last = Math.ceil(max / step - 1e-9);
	const digits = Math.max(0, 2 - Math.floor(Math.log10(step)));
	return Array.from({ length: Math.max(2, last - first + 1) }, (_, i) =>
		Number(((first + i) * step).toFixed(Math.min(12, digits)))
	);
}

/** Days, month starts or New Year's Days between two dates, at most `count` of them. */
export function dateTicks(
	from: number,
	to: number,
	count: number
): { time: number; unit: 'day' | 'month' | 'year' }[] {
	const DAY = 86_400_000;
	const days = daysBetween(from, to);
	for (const step of [1, 2, 7, 14])
		if (days / step + 1 <= count)
			return Array.from({ length: Math.floor(days / step) + 1 }, (_, i) => ({
				time: from + i * step * DAY,
				unit: 'day' as const
			}));
	const start = new Date(from);
	const months = (date: Date) => date.getUTCFullYear() * 12 + date.getUTCMonth();
	const first = months(start) + (start.getUTCDate() > 1 ? 1 : 0);
	const last = months(new Date(to));
	for (const step of [1, 2, 3, 6, 12, 24, 60, 120, 240]) {
		const begin = Math.ceil(first / step) * step;
		const total = Math.floor((last - begin) / step) + 1;
		if (total <= count)
			return Array.from({ length: Math.max(0, total) }, (_, i) => ({
				time: Date.UTC(Math.floor((begin + i * step) / 12), (begin + i * step) % 12),
				unit: step >= 12 ? ('year' as const) : ('month' as const)
			}));
	}
	return [];
}

/** Moves labels apart that would overlap, staying as close to their place as possible. */
export function spread(places: number[], gap: number, top: number, bottom: number): number[] {
	const order = places.map((_, i) => i).sort((a, b) => places[a] - places[b]);
	const result = [...places];
	let floor = top;
	for (const i of order) {
		result[i] = Math.max(places[i], floor);
		floor = result[i] + gap;
	}
	let ceiling = bottom;
	for (const i of order.reverse()) {
		result[i] = Math.min(result[i], ceiling);
		ceiling = result[i] - gap;
	}
	return result;
}

/** Writes values the way the reader's language does, with the document's unit. */
export function valueFormat(doc: ChartDoc, locale: string, largest: number) {
	const number = new Intl.NumberFormat(
		locale,
		Math.abs(largest) >= 1e6
			? { notation: 'compact', maximumFractionDigits: 2 }
			: { maximumFractionDigits: 2 }
	);
	const unit = doc.unit.trim();
	const english = locale.startsWith('en');
	if (!unit) return (value: number) => number.format(value);
	if (english && /^[$€£]$/.test(unit)) return (value: number) => unit + number.format(value);
	const space = english && unit === '%' ? '' : '\u00a0';
	return (value: number) => number.format(value) + space + unit;
}

// ── Layout ──────────────────────────────────────────────────────────────────

export function layoutScene(doc: ChartDoc, options: SceneOptions = {}): Scene {
	const {
		measure = roughMeasure,
		locale = 'en',
		names = PLAIN_NAMES,
		watermark = null,
		mini = false
	} = options;
	const { width, height } = options.size ?? FORMATS[doc.format];
	const sizes = mini
		? { pad: Math.round(height * 0.08), title: 0, subtitle: 0, label: 0, small: 0, brand: 0 }
		: TYPE_SIZES[doc.format];
	const { pad, label, small } = sizes;
	const marks: Mark[] = [];
	const hits: Hit[] = [];

	const series = seriesOf(doc, names);
	let rows = rowsOf(doc, series, names);
	if (doc.type === 'pie') rows = pieRows(doc, series, names);
	if (mini && rows.length > 9 && !isTrend(doc.type)) rows = rows.slice(0, 9);
	const empty = !series.length || !rows.length;

	const largest = Math.max(0, ...rows.map((row) => Math.abs(row.total)));
	const say = valueFormat(doc, locale, largest);
	const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
	const whole = rows.every((row) => row.values.every((value) => Number.isInteger(value ?? 0)));

	// ── Focus: "row:3" or "series:2" ──
	const focus = doc.focus;
	const focusExists =
		!!focus &&
		(series.some(({ column }) => focus === `series:${column}`) ||
			rows.some((row) => focus === `row:${row.index}`));
	const lit = (row: Row | null, one: Series | null) =>
		!focusExists ||
		(row !== null && focus === `row:${row.index}`) ||
		(one !== null && focus === `series:${one.column}`);
	const glow = (on: boolean, dimmed = 0.24) => (on ? 1 : dimmed);

	// ── Small helpers that add shapes ──
	const print = (
		id: string,
		text: string,
		x: number,
		y: number,
		change: Partial<Extract<Mark, { kind: 'text' }>> = {}
	) => {
		if (mini || !text) return;
		marks.push({
			kind: 'text',
			id,
			text,
			x,
			y,
			size: label,
			weight: 400,
			family: 'text',
			fill: PICTURE.axis,
			anchor: 'start',
			rotate: 0,
			opacity: 1,
			delay: 0,
			...change
		});
	};
	const rule = (id: string, points: Point[], stroke: string = PICTURE.line, width = 1.5) => {
		if (mini) return;
		marks.push({
			kind: 'line',
			id,
			points,
			stroke,
			width,
			reveal: 1,
			opacity: 1,
			delay: 0,
			fades: true
		});
	};
	const widthOf = (text: string, size: number, weight = 400, family: Family = 'text') =>
		mini ? 0 : measure(text, size, weight, family);

	const shorten = (
		text: string,
		room: number,
		size: number,
		weight = 400,
		family: Family = 'text'
	) => {
		if (widthOf(text, size, weight, family) <= room) return text;
		let end = text.length;
		while (end > 1 && widthOf(`${text.slice(0, end).trimEnd()}…`, size, weight, family) > room)
			end--;
		return `${text.slice(0, end).trimEnd()}…`;
	};
	const wrap = (
		text: string,
		room: number,
		size: number,
		most: number,
		weight = 400,
		family: Family = 'text'
	): { lines: string[]; whole: boolean } => {
		const words = text.trim().split(/\s+/).filter(Boolean);
		const lines: string[] = [];
		for (const word of words) {
			const longer = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
			if (lines.length && widthOf(longer, size, weight, family) <= room)
				lines[lines.length - 1] = longer;
			else lines.push(word);
		}
		const fits =
			lines.length <= most && lines.every((line) => widthOf(line, size, weight, family) <= room);
		if (fits) return { lines, whole: true };
		const kept = lines.slice(0, most);
		if (lines.length > most) kept[most - 1] = lines.slice(most - 1).join(' ');
		return { lines: kept.map((line) => shorten(line, room, size, weight, family)), whole: false };
	};

	// ── Watermark ──
	const corners = mini || !watermark ? [] : watermark.corners;
	const brandHeight = sizes.brand * (watermark && watermark.aspect < 2 ? 1.7 : 0.66);
	const brandWidth = watermark ? brandHeight * watermark.aspect : 0;
	const top = pad * 0.85;
	const bottomBrand = corners.some((corner) => corner.startsWith('bottom'));
	const footerHeight = mini
		? 0
		: Math.max(bottomBrand ? brandHeight : 0, doc.source.trim() ? small * 1.2 : 0);
	const footerTop = height - pad * 0.8 - footerHeight;
	const watermarks = corners.map((corner) => ({
		corner,
		x: corner.endsWith('left') ? pad : width - pad - brandWidth,
		y: corner.startsWith('top') ? top : footerTop + (footerHeight - brandHeight) / 2,
		w: brandWidth,
		h: brandHeight
	}));

	// ── Title block ──
	let y = mini ? pad : top + (corners.includes('top-left') ? brandHeight + pad * 0.5 : 0);
	if (!mini && (doc.title.trim() || doc.subtitle.trim())) {
		marks.push({
			kind: 'bar',
			id: 'tag',
			x: pad,
			y,
			w: sizes.title * 1.25,
			h: 7,
			radius: 3.5,
			end: 'all',
			fill:
				doc.type === 'heatmap' || doc.type === 'pie' || !series.length
					? PALETTES[doc.palette][doc.palette === 'steps' ? 2 : 0]
					: series[0].color,
			origin: { axis: 'x', at: pad },
			opacity: 1,
			delay: 0
		});
		y += 7 + sizes.title * 0.3;
		const room = width - pad * 2 - (corners.includes('top-right') ? brandWidth + pad * 0.75 : 0);
		if (doc.title.trim()) {
			let size = sizes.title;
			let wrapped = wrap(doc.title, room, size, 2, 600, 'title');
			for (const factor of [0.88, 0.76, 0.66]) {
				if (wrapped.whole) break;
				size = sizes.title * factor;
				wrapped = wrap(doc.title, room, size, 2, 600, 'title');
			}
			for (const [i, line] of wrapped.lines.entries()) {
				y += size * (i ? 1.12 : 0.86);
				print(`title ${i}`, line, pad, y, {
					size,
					weight: 600,
					family: 'title',
					fill: PICTURE.ink
				});
			}
			y += size * 0.22;
		}
		if (doc.subtitle.trim()) {
			const { lines } = wrap(doc.subtitle, width - pad * 2, sizes.subtitle, 2);
			for (const [i, line] of lines.entries()) {
				y += sizes.subtitle * (i ? 1.25 : 1.12);
				print(`subtitle ${i}`, line, pad, y, { size: sizes.subtitle, fill: PICTURE.muted });
			}
			y += sizes.subtitle * 0.3;
		}
	}
	if (corners.includes('top-right')) y = Math.max(y, top + brandHeight);
	if (corners.includes('top-left')) y = Math.max(y, top + brandHeight);

	// ── Source ──
	if (!mini && doc.source.trim()) {
		const left = corners.includes('bottom-left');
		const right = corners.includes('bottom-right');
		const room = width - pad * 2 - (Number(left) + Number(right)) * (brandWidth + pad * 0.6);
		const text = shorten(doc.source.trim(), room, small);
		print(
			'source',
			text,
			left && right ? width / 2 : left ? width - pad : pad,
			footerTop + footerHeight / 2 + small * CAP * 0.5,
			{
				size: small,
				fill: PICTURE.muted,
				anchor: left && right ? 'middle' : left ? 'end' : 'start'
			}
		);
	}
	if (!mini && footerHeight)
		rule('footer', [
			[pad, footerTop - pad * 0.32],
			[width - pad, footerTop - pad * 0.32]
		]);

	// ── Legend ──
	const drawLegend = () => {
		if (mini || series.length < 2) return;
		const box = label * 0.72;
		const gap = label * 0.42;
		let x = pad;
		y += label * 0.75;
		for (const one of series) {
			const text = shorten(one.name, width * 0.4, label * 0.92);
			const wide = box + gap + widthOf(text, label * 0.92);
			if (x > pad && x + wide > width - pad) {
				x = pad;
				y += label * 1.45;
			}
			marks.push({
				kind: 'bar',
				id: `key ${one.column}`,
				x,
				y,
				w: box,
				h: box,
				radius: 5,
				end: 'all',
				fill: one.color,
				origin: null,
				opacity: glow(lit(null, one) || !focus?.startsWith('series')),
				delay: 0
			});
			print(`key ${one.column}`, text, x + box + gap, y + box * 0.5 + label * 0.92 * CAP * 0.5, {
				size: label * 0.92,
				fill: PICTURE.ink,
				opacity: glow(lit(null, one) || !focus?.startsWith('series'), 0.5)
			});
			hits.push({
				id: `key ${one.column}`,
				x: x - 10,
				y: y - label * 0.4,
				w: wide + 20,
				h: label * 1.5,
				title: one.name,
				lines: [],
				at: [x, y],
				focus: `series:${one.column}`
			});
			x += wide + label * 1.15;
		}
		y += box;
	};

	const plotBox = (): Box => {
		const gap = mini ? 0 : pad * 0.6;
		const bottom = mini
			? height - pad
			: footerHeight
				? footerTop - pad * 0.32 - pad * 0.45
				: height - pad;
		return { x: pad, y: y + gap, w: width - pad * 2, h: Math.max(40, bottom - y - gap) };
	};

	/** Axis names: the vertical one lies on top of the plot, so nobody has to tilt their head. */
	const axisNames = (box: Box): Box => {
		if (mini) return box;
		let { y: from, h } = box;
		if (doc.yLabel.trim()) {
			print('y name', shorten(doc.yLabel.trim(), box.w * 0.6, small), box.x, from + small * 0.8, {
				size: small,
				fill: PICTURE.muted
			});
			from += small * 1.6;
			h -= small * 1.6;
		}
		if (doc.xLabel.trim()) {
			print(
				'x name',
				shorten(doc.xLabel.trim(), box.w * 0.6, small),
				box.x + box.w,
				box.y + box.h,
				{
					size: small,
					fill: PICTURE.muted,
					anchor: 'end'
				}
			);
			h -= small * 1.5;
		}
		return { ...box, y: from, h };
	};

	const share = doc.layout === 'share' && series.length > 1;
	const grouped = doc.layout === 'grouped' && series.length > 1;
	const parts = (row: Row) => row.values.map((value) => value ?? 0);
	const positive = (row: Row) => parts(row).reduce((sum, value) => sum + Math.max(0, value), 0);
	const negative = (row: Row) => parts(row).reduce((sum, value) => sum + Math.min(0, value), 0);

	/** Lines of a tooltip: every value of a row. */
	const tell = (row: Row): HitLine[] =>
		series.map((one, i) => ({
			name: one.name,
			value:
				row.values[i] === null
					? '–'
					: say(row.values[i] ?? 0) +
						(share && positive(row)
							? ` · ${percent.format(Math.max(0, row.values[i] ?? 0) / positive(row))}`
							: ''),
			color: one.color,
			focus: `series:${one.column}`
		}));

	// ── Bars and columns ────────────────────────────────────────────────────
	const drawBars = (upright: boolean) => {
		drawLegend();
		const box = axisNames(plotBox());
		const values = rows.flatMap((row) =>
			grouped || series.length === 1 ? parts(row) : [positive(row), negative(row)]
		);
		const low = share ? 0 : Math.min(0, ...values);
		const high = share ? 1 : doc.max > 0 ? doc.max : Math.max(0, ...values) || (low < 0 ? 0 : 1);
		const steps = upright ? (box.h > 420 ? 6 : 4) : 5;
		let ticks = share ? [0, 0.25, 0.5, 0.75, 1] : niceTicks(low, high, steps, whole);
		const tickText = (value: number) => (share ? percent.format(value) : say(value));
		const totals = doc.values && !share;

		if (upright) {
			const from = low < 0 ? ticks[0] : 0;
			const to = doc.max > 0 && !share ? doc.max : ticks[ticks.length - 1];
			ticks = ticks.filter((tick) => tick <= to + 1e-9);
			const axisWidth = mini
				? 0
				: Math.max(...ticks.map((tick) => widthOf(tickText(tick), small))) + 16;
			const plotX = box.x + axisWidth;
			const plotW = box.w - axisWidth;
			const band = plotW / rows.length;
			// Names go below: on one line, on two, or slanted when the columns are too narrow.
			// Slightly smaller names that can be read straight beat larger slanted ones.
			const usual = Math.min(label, Math.max(small * 0.86, band * 0.4));
			const below = (size: number) => rows.map((row) => wrap(row.name, band - 8, size, 2));
			const cut = (names: ReturnType<typeof below>) => !mini && names.some((one) => !one.whole);
			let nameSize = usual;
			let wrapped = below(nameSize);
			while (cut(wrapped) && nameSize > small * 0.82) {
				nameSize *= 0.94;
				wrapped = below(nameSize);
			}
			const slanted = cut(wrapped);
			if (slanted) nameSize = usual;
			const slope = Math.PI / 4;
			const nameRoom = Math.min(box.h * 0.3, 260);
			const longest = Math.max(0, ...rows.map((row) => widthOf(row.name, usual)));
			if (slanted) nameSize *= Math.max(0.78, Math.min(1, nameRoom / Math.sin(slope) / longest));
			const slantedNames = rows.map((row) =>
				shorten(row.name, nameRoom / Math.sin(slope), nameSize)
			);
			const namesHeight = mini
				? 0
				: slanted
					? Math.max(...slantedNames.map((name) => widthOf(name, nameSize))) * Math.sin(slope) +
						nameSize
					: Math.max(...wrapped.map((one) => one.lines.length)) * nameSize * 1.18 + nameSize * 0.3;
			const headRoom = totals && !mini ? label * 1.1 : mini ? 0 : small * 0.4;
			const plotY = box.y + headRoom;
			const plotH = Math.max(30, box.h - headRoom - namesHeight - (mini ? 0 : 8));
			const at = (value: number) =>
				plotY + plotH - ((Math.min(to, Math.max(from, value)) - from) / (to - from || 1)) * plotH;
			ticks.forEach((tick, i) => {
				const line = at(tick);
				rule(
					`grid ${i}`,
					[
						[plotX, line],
						[plotX + plotW, line]
					],
					tick === 0 ? '#3b5f86' : PICTURE.line
				);
				print(`tick ${i}`, tickText(tick), plotX - 14, line + small * CAP * 0.5, {
					size: small,
					fill: PICTURE.muted,
					anchor: 'end'
				});
			});
			const thick = Math.min(band * (grouped ? 0.82 : 0.66), mini ? 99 : grouped ? 190 : 110);
			rows.forEach((row, r) => {
				const center = plotX + band * (r + 0.5);
				const delay = rows.length > 1 ? r / (rows.length - 1) : 0;
				const zero = at(0);
				stack(row, (one, i, start, end, last) => {
					const slot = grouped ? thick / series.length : thick;
					const x = grouped ? center - thick / 2 + slot * i : center - thick / 2;
					const [a, b] = [at(start), at(end)];
					const up = end >= start;
					const gap = !last && Math.abs(a - b) > 6 ? 3 : 0;
					const w = Math.max(1, slot - (grouped ? 3 : 0));
					marks.push({
						kind: 'bar',
						id: `v ${row.index} ${one.column}`,
						x,
						y: Math.min(a, b) + (up ? gap : 0),
						w,
						h: Math.max(Math.abs(a - b) - gap, 0),
						radius: mini ? 2 : 7,
						end: last ? (up ? 'top' : 'bottom') : 'none',
						fill: row.index < 0 && series.length === 1 ? MUTED_SERIES : one.color,
						origin: { axis: 'y', at: zero },
						opacity: glow(lit(row, one)),
						delay
					});
					const value = row.values[i] ?? 0;
					const text = share ? percent.format(end - start) : say(value);
					const inside = !grouped && series.length > 1;
					const size = label * 0.86;
					if (!doc.values || mini || !value) return;
					if (inside) {
						if (
							Math.abs(a - b) > size * 1.5 &&
							widthOf(text, size) < w - 6 &&
							parts(row).filter(Boolean).length + Number(share) > 1
						)
							print(
								`n ${row.index} ${one.column}`,
								text,
								x + w / 2,
								(a + b) / 2 + size * CAP * 0.5,
								{
									size,
									fill: inkOn(one.color),
									anchor: 'middle',
									opacity: glow(lit(row, one), 0.4),
									delay
								}
							);
					} else if (grouped && widthOf(text, size) < slot + 6)
						print(`n ${row.index} ${one.column}`, text, x + w / 2, b + (up ? -10 : size + 4), {
							size,
							fill: PICTURE.ink,
							anchor: 'middle',
							opacity: glow(lit(row, one), 0.4),
							delay
						});
				});
				if (totals && !grouped && row.total && widthOf(say(row.total), label) < band + 14)
					print(
						`total ${row.index}`,
						say(row.total),
						center,
						row.total > 0 || series.length > 1 ? at(positive(row)) - 12 : at(row.total) + label,
						{
							fill: PICTURE.ink,
							weight: 600,
							anchor: 'middle',
							opacity: glow(lit(row, null) || !!focus?.startsWith('series'), 0.4),
							delay
						}
					);
				const nameY = plotY + plotH + 8;
				const shine = {
					size: nameSize,
					fill: PICTURE.axis,
					opacity: glow(lit(row, null) || !!focus?.startsWith('series'), 0.45)
				};
				if (slanted)
					print(
						`c ${row.index}`,
						slantedNames[r],
						center + nameSize * 0.3,
						nameY + nameSize * 0.9,
						{
							...shine,
							anchor: 'end',
							rotate: -45
						}
					);
				else
					wrapped[r].lines.forEach((line, i) =>
						print(
							`c ${row.index}${i ? ` ${i}` : ''}`,
							line,
							center,
							nameY + nameSize * (0.95 + i * 1.18),
							{
								...shine,
								anchor: 'middle'
							}
						)
					);
				hits.push({
					id: `row ${row.index}`,
					x: center - band / 2,
					y: plotY,
					w: band,
					h: plotH + namesHeight,
					title: row.name,
					lines: tell(row),
					focus: `row:${row.index}`,
					at: [
						center,
						at(
							grouped || series.length === 1
								? Math.max(0, ...parts(row))
								: share
									? 1
									: positive(row)
						)
					]
				});
			});
			return { ...box, x: plotX, y: plotY, w: plotW, h: plotH };
		}

		// Lying bars: names on the left, room for the figure on the right.
		const axisHeight = mini ? 0 : small * 1.7;
		const band = (box.h - axisHeight) / rows.length;
		const nameSize = Math.min(label, Math.max(14, band * 0.72));
		const nameRoom = box.w * (width > height ? 0.3 : 0.36);
		const rowNames = rows.map((row) => shorten(row.name, nameRoom, nameSize));
		const nameWidth = mini ? 0 : Math.max(...rowNames.map((name) => widthOf(name, nameSize))) + 20;
		const valueSize = Math.min(label, Math.max(14, band * 0.7));
		const valueRoom =
			totals && !mini
				? Math.max(
						...rows.map((row) =>
							widthOf(say(grouped ? Math.max(...parts(row)) : row.total), valueSize, 600)
						)
					) + 22
				: mini
					? 0
					: 14;
		const plotX = box.x + nameWidth;
		const plotW = box.w - nameWidth - valueRoom;
		const from = low;
		const to = high;
		const at = (value: number) =>
			plotX + ((Math.min(to, Math.max(from, value)) - from) / (to - from || 1)) * plotW;
		const plotH = box.h - axisHeight;
		ticks
			.filter((tick) => tick >= from - 1e-9 && tick <= to + 1e-9)
			.forEach((tick, i) => {
				const line = at(tick);
				rule(
					`grid ${i}`,
					[
						[line, box.y],
						[line, box.y + plotH]
					],
					tick === 0 ? '#3b5f86' : PICTURE.line
				);
				print(`tick ${i}`, tickText(tick), line, box.y + plotH + small * 1.25, {
					size: small,
					fill: PICTURE.muted,
					anchor: 'middle'
				});
			});
		const thick = Math.min(band * (grouped ? 0.84 : 0.7), mini ? 99 : grouped ? 170 : 72);
		rows.forEach((row, r) => {
			const center = box.y + band * (r + 0.5);
			const delay = rows.length > 1 ? r / (rows.length - 1) : 0;
			stack(row, (one, i, start, end, last) => {
				const slot = grouped ? thick / series.length : thick;
				const top = grouped ? center - thick / 2 + slot * i : center - thick / 2;
				const [a, b] = [at(start), at(end)];
				const ahead = end >= start;
				const gap = !last && Math.abs(a - b) > 6 ? 3 : 0;
				const h = Math.max(1, slot - (grouped ? 2.5 : 0));
				marks.push({
					kind: 'bar',
					id: `v ${row.index} ${one.column}`,
					x: Math.min(a, b) + (ahead ? 0 : gap),
					y: top,
					w: Math.max(Math.abs(a - b) - gap, 0),
					h,
					radius: mini ? 2 : 7,
					end: last ? (ahead ? 'right' : 'left') : 'none',
					fill: row.index < 0 && series.length === 1 ? MUTED_SERIES : one.color,
					origin: { axis: 'x', at: at(0) },
					opacity: glow(lit(row, one)),
					delay
				});
				const value = row.values[i] ?? 0;
				if (!doc.values || mini || !value) return;
				const text = share ? percent.format(end - start) : say(value);
				const size = grouped ? Math.min(valueSize, h * 0.95) : Math.min(valueSize * 0.86, h * 0.8);
				if (grouped) {
					if (size >= 13)
						print(
							`n ${row.index} ${one.column}`,
							text,
							b + (ahead ? 10 : -10),
							top + h / 2 + size * CAP * 0.5,
							{
								size,
								fill: PICTURE.ink,
								anchor: ahead ? 'start' : 'end',
								opacity: glow(lit(row, one), 0.4),
								delay
							}
						);
				} else if (
					series.length > 1 &&
					widthOf(text, size) < Math.abs(a - b) - 14 &&
					parts(row).filter(Boolean).length + Number(share) > 1
				)
					print(`n ${row.index} ${one.column}`, text, (a + b) / 2, center + size * CAP * 0.5, {
						size,
						fill: inkOn(one.color),
						anchor: 'middle',
						opacity: glow(lit(row, one), 0.4),
						delay
					});
			});
			const shown = lit(row, null) || !!focus?.startsWith('series');
			if (totals && !grouped && row.values.some((value) => value !== null)) {
				const behind = row.total < 0 && !positive(row);
				print(
					`total ${row.index}`,
					say(row.total),
					behind ? at(negative(row)) - 12 : at(positive(row)) + 12,
					center + valueSize * CAP * 0.5,
					{
						size: valueSize,
						weight: 600,
						fill: PICTURE.ink,
						anchor: behind ? 'end' : 'start',
						opacity: glow(shown, 0.4),
						delay
					}
				);
			}
			print(`c ${row.index}`, rowNames[r], plotX - 16, center + nameSize * CAP * 0.5, {
				size: nameSize,
				anchor: 'end',
				opacity: glow(shown, 0.45)
			});
			hits.push({
				id: `row ${row.index}`,
				x: box.x,
				y: center - band / 2,
				w: box.w,
				h: band,
				title: row.name,
				lines: tell(row),
				focus: `row:${row.index}`,
				at: [
					Math.min(
						plotX + plotW,
						at(
							grouped || series.length === 1
								? Math.max(0, ...parts(row))
								: share
									? 1
									: positive(row)
						)
					),
					center
				]
			});
		});
		return { ...box, x: plotX, w: plotW, h: plotH };
	};

	/** Walks the parts of one bar from the axis outwards. */
	function stack(
		row: Row,
		each: (one: Series, index: number, start: number, end: number, last: boolean) => void
	) {
		const values = parts(row);
		if (grouped || series.length === 1) {
			series.forEach((one, i) => each(one, i, 0, values[i], true));
			return;
		}
		const sum = positive(row) || 1;
		let up = 0;
		let down = 0;
		const lastUp = values.findLastIndex((value) => value > 0);
		const lastDown = values.findLastIndex((value) => value < 0);
		series.forEach((one, i) => {
			const value = share ? Math.max(0, values[i]) / sum : values[i];
			const start = value < 0 ? down : up;
			if (value < 0) down += value;
			else up += value;
			each(one, i, start, start + value, i === (value < 0 ? lastDown : lastUp));
		});
	}

	// ── Lines, areas, steps and dots ────────────────────────────────────────
	const drawTrend = () => {
		const axis = axisOf(doc.table);
		const stacked = doc.type === 'area' && !grouped && series.length > 1;
		const places = rows.map((row, i) => axisValue(doc.table.rows[row.index][0] ?? '', axis) ?? i);
		const order = rows.map((_, i) => i);
		if (axis !== 'text') order.sort((a, b) => places[a] - places[b]);
		const sorted = order.map((i) => rows[i]);
		const xs = order.map((i) => places[i]);
		const monthly =
			axis === 'date' && xs.length > 1 && xs.every((time) => new Date(time).getUTCDate() === 1);

		/** Lower and upper edge of every series at every place; null leaves a gap. */
		const edges = series.map((_, s) =>
			sorted.map((row): Point | null => {
				if (!stacked) return row.values[s] === null ? null : [0, row.values[s] ?? 0];
				const sum = share ? positive(row) || 1 : 1;
				const below = parts(row)
					.slice(0, s)
					.reduce((total, value) => total + Math.max(0, value), 0);
				return [below / sum, (below + Math.max(0, parts(row)[s])) / sum];
			})
		);
		const tops = edges.flatMap((line) => line.flatMap((edge) => (edge ? [edge[1]] : [])));
		const highest = Math.max(...tops, stacked ? 0 : -Infinity);
		const lowest = Math.min(...tops);
		// Lines may start above zero when all values lie close together; areas never do.
		const cropped = doc.type !== 'area' && lowest > 0 && (highest - lowest) / highest < 0.35;
		const asShare = stacked && share;
		const whichMax = asShare ? 1 : doc.max > 0 ? Math.max(doc.max, cropped ? lowest : 0) : highest;
		const box0 = plotBox();
		const ticks = asShare
			? [0, 0.25, 0.5, 0.75, 1]
			: niceTicks(
					cropped ? lowest : Math.min(0, lowest),
					whichMax || 1,
					box0.h > 420 ? 6 : 4,
					whole
				);
		const from = ticks[0];
		const to = doc.max > 0 && !asShare ? Math.max(doc.max, from + 1) : ticks[ticks.length - 1];
		const tickText = (value: number) => (asShare ? percent.format(value) : say(value));

		// Names stand at the line ends when there is room; otherwise a legend explains them.
		const lastEdge = edges.map((line) => line.findLast((edge) => edge !== null) ?? null);
		const endText = series.map((one, s) => {
			const row = sorted.findLast((item) => item.values[s] !== null);
			const edge = lastEdge[s];
			// The label speaks the same language as the axis: shares in a 100 % chart.
			const value =
				!row || !edge ? '' : tickText(asShare ? edge[1] - edge[0] : (row.values[s] ?? 0));
			const figure = doc.values && doc.type !== 'scatter' ? value : '';
			return series.length > 1 ? { name: one.name, figure } : { name: '', figure };
		});
		const nameSize = label * 0.92;
		const endRoom = Math.min(width * (width > height ? 0.24 : 0.28), 340);
		const lineHeight = nameSize * 1.28;
		const direct =
			!mini &&
			doc.type !== 'scatter' &&
			series.length <= 8 &&
			lineHeight * series.length < box0.h * 0.75;
		if (!direct) drawLegend();
		const box = axisNames(plotBox());

		const figureWidth = Math.max(
			0,
			...endText.map(({ figure }) => (figure ? widthOf(figure, nameSize, 600) : 0))
		);
		const endNames = endText.map(({ name }) =>
			shorten(name, endRoom - (figureWidth ? figureWidth + 12 : 0), nameSize)
		);
		const endWidth = direct
			? Math.max(
					0,
					...endText.map(
						({ figure }, s) =>
							(figure ? widthOf(figure, nameSize, 600) : 0) +
							(figure && endNames[s] ? 12 : 0) +
							widthOf(endNames[s], nameSize)
					)
				) + 24
			: mini
				? 2
				: 16;
		const axisWidth = mini
			? 0
			: Math.max(...ticks.map((tick) => widthOf(tickText(tick), small))) + 18;
		const plotX = box.x + axisWidth;
		const plotW = box.w - axisWidth - endWidth;
		const plotY = box.y + (mini ? 0 : small * 0.5);
		const plotH = box.h - (mini ? 0 : small * 2.2);
		const first = axis === 'text' ? 0 : xs[0];
		const last = axis === 'text' ? xs.length - 1 : xs[xs.length - 1];
		const inset = doc.type === 'scatter' && !mini ? 16 : mini ? 2 : 6;
		const xAt = (i: number) =>
			last === first
				? plotX + plotW / 2
				: plotX +
					inset +
					(((axis === 'text' ? i : xs[i]) - first) / (last - first)) * (plotW - inset * 2);
		const timeAt = (time: number) =>
			plotX + inset + ((time - first) / (last - first || 1)) * (plotW - inset * 2);
		const yAt = (value: number) =>
			plotY + plotH - ((Math.min(to, Math.max(from, value)) - from) / (to - from || 1)) * plotH;

		ticks
			.filter((tick) => tick <= to + 1e-9)
			.forEach((tick, i) => {
				const line = yAt(tick);
				rule(
					`grid ${i}`,
					[
						[plotX, line],
						[plotX + plotW, line]
					],
					i === 0 ? '#3b5f86' : PICTURE.line
				);
				print(`tick ${i}`, tickText(tick), plotX - 16, line + small * CAP * 0.5, {
					size: small,
					fill: PICTURE.muted,
					anchor: 'end'
				});
			});
		drawPlaces();

		const step = doc.type === 'step';
		const fewPoints = sorted.length <= 24;
		const strokeWidth = mini ? 2.2 : 5;
		series.forEach((one, s) => {
			const opacity = glow(lit(null, one), 0.2);
			const delay = series.length > 1 ? s / series.length : 0;
			const runs: number[][] = [];
			edges[s].forEach((edge, i) => {
				if (!edge) return;
				const run = runs[runs.length - 1];
				if (run && run[run.length - 1] === i - 1) run.push(i);
				else runs.push([i]);
			});
			if (doc.type !== 'scatter')
				runs.forEach((run, part) => {
					const trace = (edge: 0 | 1): Point[] =>
						run.flatMap((i, k): Point[] => {
							const point: Point = [xAt(i), yAt(edges[s][i]?.[edge] ?? 0)];
							if (!step || k === 0) return [point];
							return [[point[0], yAt(edges[s][run[k - 1]]?.[edge] ?? 0)], point];
						});
					const upper = trace(1);
					if (doc.type === 'area')
						marks.push({
							kind: 'area',
							id: `area ${one.column} ${part}`,
							upper,
							lower: stacked ? trace(0) : upper.map(([x]): Point => [x, yAt(Math.max(from, 0))]),
							fill: one.color,
							reveal: 1,
							opacity: opacity * (stacked ? 0.62 : 0.16),
							delay
						});
					marks.push({
						kind: 'line',
						id: `line ${one.column} ${part}`,
						points: upper,
						stroke: one.color,
						width: strokeWidth,
						reveal: 1,
						opacity,
						delay
					});
				});
			if (mini && doc.type !== 'scatter') return;
			const lastIndex = edges[s].findLastIndex((edge) => edge !== null);
			edges[s].forEach((edge, i) => {
				const isEnd = i === lastIndex;
				const alone = !edges[s][i - 1] && !edges[s][i + 1];
				if (!edge || (doc.type !== 'scatter' && !isEnd && !fewPoints && !alone)) return;
				if (doc.type === 'area' && stacked && !isEnd) return;
				marks.push({
					kind: 'dot',
					id: `dot ${one.column} ${sorted[i].index}`,
					x: xAt(i),
					y: yAt(edge[1]),
					r: mini ? 3.4 : doc.type === 'scatter' ? 11 : isEnd ? 9 : 6,
					fill: one.color,
					ring: PICTURE.background,
					ringWidth: mini ? 1 : 3,
					opacity,
					delay: sorted.length > 1 ? i / (sorted.length - 1) : 0
				});
			});
		});

		if (direct) {
			const middle = lastEdge.map((edge) =>
				edge ? yAt(stacked ? (edge[0] + edge[1]) / 2 : edge[1]) : plotY
			);
			const spots = spread(
				middle,
				lineHeight,
				plotY + lineHeight * 0.3,
				plotY + plotH - lineHeight * 0.2
			);
			series.forEach((one, s) => {
				if (!lastEdge[s]) return;
				const x = plotX + plotW + 18;
				const on = lit(null, one);
				const baseline = spots[s] + nameSize * CAP * 0.5;
				if (Math.abs(spots[s] - middle[s]) > nameSize * 0.5)
					rule(
						`lead ${one.column}`,
						[
							[plotX + plotW - inset + 11, middle[s]],
							[x - 5, spots[s]]
						],
						one.color,
						2
					);
				const { figure } = endText[s];
				print(`end n ${one.column}`, figure, x, baseline, {
					size: nameSize,
					weight: 600,
					fill: PICTURE.ink,
					opacity: glow(on, 0.4),
					delay: 1
				});
				const shift = figure ? widthOf(figure, nameSize, 600) + 12 : 0;
				print(`end c ${one.column}`, endNames[s], x + shift, baseline, {
					size: nameSize,
					opacity: glow(on, 0.4),
					delay: 1
				});
			});
		}

		sorted.forEach((row, i) => {
			const x = xAt(i);
			const before = i ? (xAt(i - 1) + x) / 2 : plotX;
			const after = i < sorted.length - 1 ? (x + xAt(i + 1)) / 2 : plotX + plotW;
			hits.push({
				id: `row ${row.index}`,
				x: before,
				y: plotY,
				w: Math.max(1, after - before),
				h: plotH,
				title: placeName(i, true),
				lines: tell(row).map((line, s) => ({
					...line,
					y: edges[s][i] ? yAt((edges[s][i] as Point)[1]) : undefined
				})),
				at: [
					x,
					Math.min(...edges.map((line) => (line[i] ? yAt((line[i] as Point)[1]) : plotY + plotH)))
				],
				crosshair: true
			});
		});
		return { ...box, x: plotX, y: plotY, w: plotW, h: plotH };

		/** The day, month, number or name at one place along the axis. */
		function placeName(i: number, long = false): string {
			if (axis !== 'date') return sorted[i].name;
			const date = new Date(xs[i]);
			// Figures per month: "Jan 2025, Feb, Mar" instead of the first day of each.
			const year = long || i === 0 || date.getUTCMonth() === 0;
			return new Intl.DateTimeFormat(locale, {
				...(monthly ? {} : { day: 'numeric' }),
				month: long ? 'long' : 'short',
				...((monthly ? year : long) ? { year: 'numeric' } : {}),
				timeZone: 'UTC'
			}).format(date);
		}

		function drawPlaces() {
			if (mini) return;
			const base = plotY + plotH + small * 1.5;
			const put = (id: string, text: string, x: number) => {
				const half = widthOf(text, small) / 2;
				print(id, text, Math.min(width - pad - half, Math.max(box.x + half, x)), base, {
					size: small,
					fill: PICTURE.muted,
					anchor: 'middle'
				});
			};
			if (axis === 'number') {
				niceTicks(first, last, 6, xs.every(Number.isInteger))
					.filter((tick) => tick >= first && tick <= last)
					.forEach((tick, i) =>
						put(
							`place ${i}`,
							new Intl.NumberFormat(locale, { useGrouping: last > 3000 || first < 1000 }).format(
								tick
							),
							timeAt(tick)
						)
					);
				return;
			}
			const widest = Math.max(...sorted.map((_, i) => widthOf(placeName(i), small)));
			const fit = Math.max(2, Math.floor(plotW / (widest + small * 1.3)));
			if (axis === 'text' || sorted.length <= fit) {
				const every = Math.max(1, Math.ceil(sorted.length / fit));
				sorted.forEach((row, i) => {
					if (i % every === 0)
						put(`place ${row.index}`, shorten(placeName(i), plotW * 0.4, small), xAt(i));
				});
				return;
			}
			const span = new Date(last).getUTCFullYear() - new Date(first).getUTCFullYear();
			dateTicks(first, last, Math.min(fit, 8)).forEach(({ time, unit }, i) => {
				const text = new Intl.DateTimeFormat(
					locale,
					unit === 'year'
						? { year: 'numeric', timeZone: 'UTC' }
						: unit === 'month'
							? { month: 'short', ...(span ? { year: '2-digit' } : {}), timeZone: 'UTC' }
							: { day: 'numeric', month: 'short', timeZone: 'UTC' }
				).format(time);
				put(`place ${i}`, text, timeAt(time));
			});
		}
	};

	// ── Pie ─────────────────────────────────────────────────────────────────
	const drawPie = () => {
		const box = plotBox();
		const sum = rows.reduce((total, row) => total + row.total, 0) || 1;
		const wide = box.w > box.h * 1.25;
		const size = mini
			? Math.min(box.w, box.h)
			: wide
				? Math.min(box.h, box.w * 0.42)
				: Math.min(box.w * 0.66, box.h * 0.54);
		const cx = mini ? width / 2 : wide ? box.x + size / 2 + box.w * 0.03 : box.x + box.w / 2;
		const cy = mini ? height / 2 : wide ? box.y + box.h / 2 : box.y + size / 2;
		const colors = pieColors(doc, rows);
		let angle = 0;
		rows.forEach((row, r) => {
			const sweep = (row.total / sum) * Math.PI * 2;
			const [start, end] = [angle, angle + sweep];
			angle = end;
			const on = lit(row, null);
			// A sliver of background keeps neighbours apart.
			const gap = rows.length > 1 ? Math.min(0.012 * (mini ? 2.5 : 1), sweep * 0.25) : 0;
			const outer = (size / 2) * (focusExists && on ? 1 : 0.96);
			marks.push({
				kind: 'slice',
				id: `slice ${row.index}`,
				cx,
				cy,
				inner: size * (mini ? 0.26 : 0.3),
				outer,
				start: start + gap,
				end: end - gap,
				fill: colors[r],
				opacity: glow(on),
				delay: 0
			});
			const middle = (start + end) / 2;
			hits.push({
				id: `slice ${row.index}`,
				x: cx - size / 2,
				y: cy - size / 2,
				w: size,
				h: size,
				title: row.name,
				lines: [
					{
						name: percent.format(row.total / sum),
						value: say(row.total),
						color: colors[r],
						focus: `row:${row.index}`
					}
				],
				at: [cx + Math.sin(middle) * size * 0.4, cy - Math.cos(middle) * size * 0.4],
				markId: `slice ${row.index}`
			});
		});
		if (mini) return box;
		const center = rows.find((row) => focusExists && lit(row, null));
		const big = shorten(
			center ? percent.format(center.total / sum) : say(sum),
			size * 0.52,
			size * 0.15,
			600,
			'title'
		);
		print('pie sum', big, cx, cy + size * 0.035, {
			size: size * 0.15,
			weight: 600,
			family: 'title',
			fill: PICTURE.ink,
			anchor: 'middle'
		});
		print(
			'pie what',
			shorten(center ? center.name : names.total, size * 0.5, small),
			cx,
			cy + size * 0.035 + small * 1.5,
			{
				size: small,
				fill: PICTURE.muted,
				anchor: 'middle'
			}
		);

		// Every slice is named in a list; labels around a circle collide.
		const listX = wide ? cx + size / 2 + box.w * 0.07 : box.x + box.w * 0.06;
		const listW = wide ? box.x + box.w - listX : box.w * 0.88;
		const listY = wide ? box.y : box.y + size + label * 0.9;
		const listH = wide ? box.h : box.h - size - label * 0.9;
		const line = Math.min(label * 2, listH / rows.length);
		const font = Math.min(label, line * 0.72);
		const offset = listY + Math.max(0, wide ? (listH - line * rows.length) / 2 : 0);
		const shareWidth = Math.max(
			...rows.map((row) => widthOf(percent.format(row.total / sum), font, 600))
		);
		const valueWidth = doc.values
			? Math.max(...rows.map((row) => widthOf(say(row.total), font))) + font * 0.9
			: 0;
		rows.forEach((row, r) => {
			const middle = offset + line * (r + 0.5);
			const on = glow(lit(row, null), 0.45);
			const box_ = font * 0.72;
			marks.push({
				kind: 'bar',
				id: `key ${row.index}`,
				x: listX,
				y: middle - box_ / 2,
				w: box_,
				h: box_,
				radius: 5,
				end: 'all',
				fill: colors[r],
				origin: null,
				opacity: on,
				delay: r / rows.length
			});
			const baseline = middle + font * CAP * 0.5;
			print(
				`c ${row.index}`,
				shorten(row.name, listW - box_ - font * 0.6 - shareWidth - valueWidth - font * 0.6, font),
				listX + box_ + font * 0.6,
				baseline,
				{
					size: font,
					fill: PICTURE.ink,
					opacity: on,
					delay: r / rows.length
				}
			);
			if (doc.values)
				print(
					`total ${row.index}`,
					say(row.total),
					listX + listW - shareWidth - font * 0.9,
					baseline,
					{
						size: font,
						fill: PICTURE.muted,
						anchor: 'end',
						opacity: on,
						delay: r / rows.length
					}
				);
			print(`share ${row.index}`, percent.format(row.total / sum), listX + listW, baseline, {
				size: font,
				weight: 600,
				fill: PICTURE.ink,
				anchor: 'end',
				opacity: on,
				delay: r / rows.length
			});
			if (r)
				rule(`row ${row.index}`, [
					[listX, offset + line * r],
					[listX + listW, offset + line * r]
				]);
			hits.push({
				id: `row ${row.index}`,
				x: listX,
				y: middle - line / 2,
				w: listW,
				h: line,
				title: row.name,
				lines: [
					{
						name: percent.format(row.total / sum),
						value: say(row.total),
						color: colors[r],
						focus: `row:${row.index}`
					}
				],
				at: [listX + box_ / 2, middle]
			});
		});
		return box;
	};

	// ── Heatmap ─────────────────────────────────────────────────────────────
	const drawHeatmap = () => {
		const box = axisNames(plotBox());
		const headSize = label * 0.88;
		const nameRoom = box.w * (width > height ? 0.24 : 0.3);
		const gridH = (from: number) => box.h - from;
		const nameSize0 = Math.min(label, Math.max(14, ((box.h * 0.9) / rows.length) * 0.62));
		const rowNames = rows.map((row) => shorten(row.name, nameRoom, nameSize0));
		const nameWidth = mini ? 0 : Math.max(...rowNames.map((name) => widthOf(name, nameSize0))) + 22;
		const plotX = box.x + nameWidth;
		const cellW = (box.w - nameWidth) / series.length;
		const heads = series.map((one) => wrap(one.name, cellW - 12, headSize, 2));
		const headHeight = mini
			? 0
			: Math.max(...heads.map((head) => head.lines.length)) * headSize * 1.16 + 14;
		const cellH = gridH(headHeight) / rows.length;
		const all = rows.flatMap((row) => parts(row).map(Math.abs));
		const most = doc.max > 0 ? doc.max : Math.max(1e-9, ...all);
		const hue = PALETTES[doc.palette][doc.palette === 'steps' ? 2 : 0];
		const gap = mini ? 1.5 : 5;
		series.forEach((one, s) => {
			heads[s].lines.forEach((line, i) =>
				print(
					`head ${one.column} ${i}`,
					line,
					plotX + cellW * (s + 0.5),
					box.y + headHeight - 14 - (heads[s].lines.length - 1 - i) * headSize * 1.16,
					{
						size: headSize,
						anchor: 'middle',
						opacity: glow(lit(null, one) || !!focus?.startsWith('row'), 0.45)
					}
				)
			);
		});
		rows.forEach((row, r) => {
			const cellY = box.y + headHeight + cellH * r;
			print(`c ${row.index}`, rowNames[r], plotX - 18, cellY + cellH / 2 + nameSize0 * CAP * 0.5, {
				size: nameSize0,
				anchor: 'end',
				opacity: glow(lit(row, null) || !!focus?.startsWith('series'), 0.45)
			});
			series.forEach((one, s) => {
				const value = row.values[s];
				const fill = value ? heat(hue, Math.min(1, Math.abs(value) / most)) : PICTURE.raised;
				const x = plotX + cellW * s + gap / 2;
				const top = cellY + gap / 2;
				const delay = (r / rows.length + s / series.length) / 2;
				marks.push({
					kind: 'bar',
					id: `v ${row.index} ${one.column}`,
					x,
					y: top,
					w: cellW - gap,
					h: cellH - gap,
					radius: mini ? 1.5 : 8,
					end: 'all',
					fill,
					origin: null,
					opacity: glow(lit(row, one)),
					delay
				});
				const text = value === null ? '–' : say(value);
				const size = Math.min(label * 0.95, cellH * 0.5);
				if (doc.values && size >= 13 && widthOf(text, size) < cellW - 12)
					print(
						`n ${row.index} ${one.column}`,
						text,
						x + (cellW - gap) / 2,
						top + (cellH - gap) / 2 + size * CAP * 0.5,
						{
							size,
							fill: value ? inkOn(fill) : PICTURE.muted,
							anchor: 'middle',
							opacity: glow(lit(row, one), 0.4),
							delay
						}
					);
				hits.push({
					id: `cell ${row.index} ${one.column}`,
					x: x - gap / 2,
					y: top - gap / 2,
					w: cellW,
					h: cellH,
					title: row.name,
					lines: [{ name: one.name, value: text, color: fill, focus: `row:${row.index}` }],
					at: [x + cellW / 2, top]
				});
			});
		});
		return box;
	};

	let plot: Box = plotBox();
	if (!empty) {
		if (doc.type === 'pie') plot = drawPie();
		else if (doc.type === 'heatmap') plot = drawHeatmap();
		else if (isTrend(doc.type)) plot = drawTrend();
		else plot = drawBars(doc.type === 'column');
	}
	return { width, height, marks, hits, watermarks, plot, empty };
}

/** At most eight slices, the rest added up: a circle with more cannot be read. */
function pieRows(doc: ChartDoc, series: Series[], names: Naming): Row[] {
	const positive = rowsOf({ ...doc, limit: 0 }, series, names).filter((row) => row.total > 0);
	const limit = Math.min(doc.limit || 8, 8);
	if (positive.length <= limit) return positive;
	return rowsOf({ ...doc, limit: doc.limit ? limit : 7 }, series, names).filter(
		(row) => row.total > 0
	);
}

/** Colours stay with the slice when the order changes: they follow the table. */
export function pieColors(doc: ChartDoc, rows: Row[]): string[] {
	const palette = PALETTES[doc.palette];
	const ranks = rows
		.filter((row) => row.index >= 0)
		.map((row) => row.index)
		.sort((a, b) => a - b);
	return rows.map((row) =>
		row.index < 0
			? MUTED_SERIES
			: (doc.colors[row.name] ?? palette[ranks.indexOf(row.index)] ?? MUTED_SERIES)
	);
}
