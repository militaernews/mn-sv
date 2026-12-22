/**
 * What the figures say, as facts the page turns into sentences: suggestions for the
 * subtitle and the description that people hear instead of seeing the picture.
 */
import {
	axisOf,
	axisValue,
	isTrend,
	newDoc,
	rowsOf,
	seriesOf,
	PLAIN_NAMES,
	type ChartDoc,
	type Naming
} from './model.js';

export type Finding =
	/** The largest row and its share of everything. */
	| { id: 'leader'; name: string; value: number; share: number | null }
	/** How often the first row fits into the second one. */
	| { id: 'lead'; name: string; other: string; times: number }
	/** The sum of all rows. */
	| { id: 'sum'; value: number; count: number }
	/** The series that moved most between the first and the last place. */
	| { id: 'change'; name: string; from: number; to: number; share: number | null }
	/** The highest point of a series along the way. */
	| { id: 'peak'; name: string; value: number; place: string };

export function findingsOf(doc: ChartDoc, names: Naming = PLAIN_NAMES): Finding[] {
	const series = seriesOf(doc, names);
	const plain = newDoc({
		...doc,
		limit: 0,
		order: 'largest',
		type: isTrend(doc.type) ? 'line' : 'bar'
	});
	const rows = rowsOf(plain, series, names);
	if (!series.length || rows.length < 2) return [];

	const axis = axisOf(doc.table);
	if (isTrend(doc.type) || axis !== 'text') {
		const order = [...rowsOf({ ...plain, type: 'line' }, series, names)];
		if (axis !== 'text')
			order.sort((a, b) => {
				const place = (index: number) => axisValue(doc.table.rows[index][0], axis) ?? 0;
				return place(a.index) - place(b.index);
			});
		const list: Finding[] = [];
		const moves = series.flatMap((one, s) => {
			const values = order.flatMap((row) => (row.values[s] === null ? [] : [row.values[s] ?? 0]));
			if (values.length < 2) return [];
			const [from, to] = [values[0], values[values.length - 1]];
			return [{ name: one.name, from, to, share: from > 0 ? (to - from) / from : null }];
		});
		const biggest = moves
			.filter((move) => move.from !== move.to)
			.sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from))[0];
		if (biggest) list.push({ id: 'change', ...biggest });
		const peak = series
			.flatMap((one, s) =>
				order.map((row, i) => ({ name: one.name, value: row.values[s] ?? -Infinity, row, i }))
			)
			.sort((a, b) => b.value - a.value)[0];
		// A peak at either end is already told by the change.
		if (peak && peak.i > 0 && peak.i < order.length - 1)
			list.push({ id: 'peak', name: peak.name, value: peak.value, place: peak.row.name });
		return list;
	}

	const positive = rows.every((row) => row.values.every((value) => (value ?? 0) >= 0));
	const total = rows.reduce((sum, row) => sum + row.total, 0);
	const [first, second] = rows;
	const list: Finding[] = [];
	if (first.total > second.total) {
		list.push({
			id: 'leader',
			name: first.name,
			value: first.total,
			share: positive && total > 0 ? first.total / total : null
		});
		const times = second.total > 0 ? first.total / second.total : 0;
		if (times >= 1.5)
			list.push({
				id: 'lead',
				name: first.name,
				other: second.name,
				times: Math.round(times * 10) / 10
			});
	}
	if (positive && total > 0) list.push({ id: 'sum', value: total, count: rows.length });
	return list;
}
