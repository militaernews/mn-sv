import { m } from '#lib/paraglide/messages.js';

type Message = (inputs?: Record<string, unknown>) => string;

/** Look up a Paraglide message by key, e.g. an action result's `message`. */
export function t(key: string, inputs?: Record<string, unknown>): string {
	const message = (m as unknown as Record<string, Message | undefined>)[key];
	return message ? message(inputs) : key;
}
