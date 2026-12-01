/** Pure helpers behind SearchSelect: matching, grouping, selection and keyboard movement. */

export interface SelectOption {
	value: string;
	label: string;
	/** A short emoji or symbol shown before the label; the label always carries the meaning. */
	icon?: string;
	/** Options with the same group are listed under one heading, in first-seen order. */
	group?: string;
	/** Secondary text shown under the label and searched as well. */
	hint?: string;
	/** Extra search terms that are not shown (codes, synonyms, other languages). */
	keywords?: string;
	disabled?: boolean;
}

export interface OptionGroup {
	group: string | undefined;
	options: SelectOption[];
}

/** Lower case without diacritics, so "Österreich" matches "oster" and "Zürich" matches "zurich". */
export function normalize(text: string): string {
	return text
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.replace(/ß/g, 'ss')
		.toLowerCase()
		.trim();
}

function haystack(option: SelectOption): string {
	return normalize([option.label, option.hint, option.keywords, option.value].join(' '));
}

/** True when every word of the query appears somewhere in the option's text. */
export function matches(option: SelectOption, query: string): boolean {
	const words = normalize(query).split(/\s+/).filter(Boolean);
	if (!words.length) return true;
	const text = haystack(option);
	return words.every((word) => text.includes(word));
}

/** Matching options; labels that start with the query come first, otherwise the order is kept. */
export function filterOptions(options: SelectOption[], query: string): SelectOption[] {
	const needle = normalize(query);
	const found = options.filter((option) => matches(option, query));
	if (!needle) return found;
	const starts = (option: SelectOption) => normalize(option.label).startsWith(needle);
	return [...found.filter(starts), ...found.filter((option) => !starts(option))];
}

/** Options grouped by `group`, groups in first-seen order. Flattening gives the visible order. */
export function groupOptions(options: SelectOption[]): OptionGroup[] {
	const groups: OptionGroup[] = [];
	for (const option of options) {
		const last = groups.find((entry) => entry.group === option.group);
		if (last) last.options.push(option);
		else groups.push({ group: option.group, options: [option] });
	}
	return groups;
}

/** Add or remove `value`, keeping the order in which values were picked. */
export function toggleValue(values: readonly string[], value: string): string[] {
	return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

/** The options for `values`, in the order of `values`; unknown values keep their raw text. */
export function selectedOptions(
	options: readonly SelectOption[],
	values: readonly string[]
): SelectOption[] {
	return values.map(
		(value) => options.find((option) => option.value === value) ?? { value, label: value }
	);
}

export type Move = 'next' | 'previous' | 'first' | 'last';

/**
 * The index of the next active option after `move`, skipping disabled ones.
 * Next and previous wrap around; -1 when nothing can be active.
 */
export function moveActive(options: readonly SelectOption[], current: number, move: Move): number {
	const count = options.length;
	const enabled = (index: number) => !options[index]?.disabled;
	if (!count || !options.some((option) => !option.disabled)) return -1;
	if (move === 'first' || move === 'last') {
		const step = move === 'first' ? 1 : -1;
		for (let index = move === 'first' ? 0 : count - 1; index >= 0 && index < count; index += step) {
			if (enabled(index)) return index;
		}
		return -1;
	}
	const step = move === 'next' ? 1 : -1;
	let index = current < 0 ? (step === 1 ? -1 : count) : current;
	for (let tries = 0; tries < count; tries += 1) {
		index = (index + step + count) % count;
		if (enabled(index)) return index;
	}
	return -1;
}
