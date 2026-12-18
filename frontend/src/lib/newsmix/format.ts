/** Short numbers for dense lists: 1234 → "1.2K" / "1,2 Tsd.". */
export function compact(value: number, locale: string): string {
	return numberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

/** Full numbers with grouping in the viewer's language. */
export function full(value: number, locale: string): string {
	return numberFormat(locale).format(value);
}

// Formatting is a hot path in long lists, and building a formatter is not cheap;
// there are only a handful of locale/option combinations.
const formats = new Map<string, Intl.NumberFormat>();

function numberFormat(locale: string, options?: Intl.NumberFormatOptions): Intl.NumberFormat {
	const key = options ? `${locale}:${JSON.stringify(options)}` : locale;
	let format = formats.get(key);
	if (!format) {
		format = new Intl.NumberFormat(locale, options);
		formats.set(key, format);
	}
	return format;
}
