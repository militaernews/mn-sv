/** Short numbers for dense lists: 1234 → "1.2K" / "1,2 Tsd.". */
export function compact(value: number, locale: string): string {
	return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(
		value
	);
}

/** Full numbers with grouping in the viewer's language. */
export function full(value: number, locale: string): string {
	return new Intl.NumberFormat(locale).format(value);
}
