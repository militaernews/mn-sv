/** Which fields of the form differ from the stored channel. Pure. */
type Value = string | boolean | readonly string[] | null | undefined;

const plain = (value: Value) =>
	typeof value === 'object' && value ? value.join('\n') : String(value ?? '').trim();

/** The changed fields in the order of `keys`. An empty field and a missing one are the same. */
export function editedKeys<K extends string>(
	before: Partial<Record<K, unknown>>,
	now: Partial<Record<K, unknown>>,
	keys: readonly K[]
): K[] {
	return keys.filter((key) => plain(before[key] as Value) !== plain(now[key] as Value));
}
