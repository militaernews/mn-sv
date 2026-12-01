/** litfass texts live in the site's messages with a `litfass` prefix (`litfassManagerTitle`). */
import { m } from '#lib/paraglide/messages.js';

type Message = (values?: Record<string, string>) => string;
const messages = m as unknown as Record<string, Message | undefined>;

export function t(key: string, values?: Record<string, string>): string {
	const name = `litfass${key[0].toUpperCase()}${key.slice(1)}`;
	return messages[name]?.(values) ?? key;
}
