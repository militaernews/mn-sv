/**
 * Undo and redo for immutable states. Changes with the same key that follow each other
 * quickly, such as the letters of a word, count as one step.
 */
export interface History<T> {
	past: T[];
	present: T;
	future: T[];
	key: string;
	at: number;
}

const MOST = 100;
const PAUSE = 900;

export const begin = <T>(present: T): History<T> => ({
	past: [],
	present,
	future: [],
	key: '',
	at: 0
});

export function record<T>(history: History<T>, next: T, key = '', now = Date.now()): History<T> {
	if (next === history.present) return history;
	const joined = key !== '' && key === history.key && now - history.at < PAUSE;
	return {
		past: joined ? history.past : [...history.past, history.present].slice(-MOST),
		present: next,
		future: [],
		key,
		at: now
	};
}

export function undo<T>(history: History<T>): History<T> {
	const { past, present, future } = history;
	if (!past.length) return history;
	return {
		past: past.slice(0, -1),
		present: past[past.length - 1],
		future: [present, ...future],
		key: '',
		at: 0
	};
}

export function redo<T>(history: History<T>): History<T> {
	const { past, present, future } = history;
	if (!future.length) return history;
	return { past: [...past, present], present: future[0], future: future.slice(1), key: '', at: 0 };
}
