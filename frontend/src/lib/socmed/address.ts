/** Shows where a search goes before it is opened: the address in readable form, with the
 *  parts that come from the reader marked. Pure and testable. */
import type { ToolkitTool } from './types.js';

export interface AddressPart {
	text: string;
	/** `value` is filled in, `gap` still waits for something. */
	kind: 'host' | 'plain' | 'value' | 'gap';
}

/** Percent signs and plus signs back into the characters they stand for. */
function readable(text: string, inQuery: boolean): string {
	const spaced = inQuery ? text.replace(/\+/g, ' ') : text;
	try {
		return decodeURIComponent(spaced);
	} catch {
		return spaced;
	}
}

/**
 * @param values what is filled in, by field name
 * @param names what each field asks for, shown while it is empty
 */
export function addressParts(
	tool: ToolkitTool,
	values: Record<string, string>,
	names: Record<string, string> = {}
): AddressPart[] {
	const template = (tool.url ?? '')
		// Encryption is the rule and needs no words; its absence stays visible.
		.replace(/^https:\/\/(www\.)?/, '')
		// A slash behind the bare host says nothing.
		.replace(/^([^/?#]+)\/$/, '$1');
	const parts: AddressPart[] = [];
	const add = (text: string, kind: AddressPart['kind']) => {
		if (text) parts.push({ text, kind });
	};
	const host = /^(http:\/\/)?[^/?#]*/.exec(template)?.[0] ?? '';
	add(host, 'host');
	let inQuery = false;
	for (const piece of template.slice(host.length).split(/(\{\w+\})/)) {
		const name = /^\{(\w+)\}$/.exec(piece)?.[1];
		if (name) {
			const value = (values[name] ?? '').trim();
			add(value || names[name] || name, value ? 'value' : 'gap');
		} else {
			inQuery ||= /[?#]/.test(piece);
			add(readable(piece, inQuery), 'plain');
		}
	}
	return parts;
}
