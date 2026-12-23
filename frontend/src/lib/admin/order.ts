/** The order of a table, short enough for an address: `events` is the order people expect
 *  first (the most on top, names from A), `-events` the other way round. */

export type SortDirection = 'ascending' | 'descending';

export interface Column<T> {
	/** What to compare. Rows without a value come last in both directions. */
	value: (row: T) => string | number | null | undefined;
	/** The direction of the first click. */
	first: SortDirection;
}
export type Columns<T> = Record<string, Column<T>>;

/** The order after a click on a column. */
export const turned = (order: string, column: string) => (order === column ? `-${column}` : column);

/** How a column is sorted right now, or undefined when another one is. */
export function directionOf(
	order: string,
	column: string,
	first: SortDirection
): SortDirection | undefined {
	if (order === column) return first;
	if (order !== `-${column}`) return undefined;
	return first === 'ascending' ? 'descending' : 'ascending';
}

/** An order from an address; anything unknown becomes the standard one. */
export function readOrder(text: string | null, columns: Columns<never>, standard: string): string {
	const column = text?.replace(/^-/, '') ?? '';
	return text && Object.hasOwn(columns, column) ? text : standard;
}

/** The rows in that order. Equal rows keep the order they came in. */
export function inOrder<T>(
	rows: readonly T[],
	order: string,
	columns: Columns<T>,
	locale: string
): T[] {
	const name = order.replace(/^-/, '');
	const column = columns[name];
	if (!column) return [...rows];
	const factor = directionOf(order, name, column.first) === 'descending' ? -1 : 1;
	const { compare } = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
	return rows.toSorted((a, b) => {
		const [x, y] = [column.value(a) ?? null, column.value(b) ?? null];
		if (x === null || y === null) return Number(x === null) - Number(y === null);
		return (
			factor *
			(typeof x === 'number' && typeof y === 'number' ? x - y : compare(String(x), String(y)))
		);
	});
}
