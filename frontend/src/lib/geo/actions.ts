/** What several parts of the page do in the same way, each with a way back. */
import { m } from '#lib/paraglide/messages.js';
import { toasts } from '#lib/toast.svelte.js';
import { readPlaces } from './board.js';
import { maps } from './maps.svelte.js';
import { stage } from './stage.svelte.js';

const undo = () => ({ label: m.toastUndo(), run: () => maps.undo() });

/** Adds places from pasted text or a file; false when there were none in it. */
export function takePlaces(source: string): boolean {
	const board = readPlaces(source);
	if (!board) return false;
	const { items, title } = maps.doc;
	maps.change({ items: [...items, ...board.items], title: title || board.title });
	stage.show(board.items);
	toasts.show(m.geoAdded({ count: board.items.length }), { action: undo() });
	return true;
}

export function discard(id: string) {
	stage.remove(id);
	toasts.show(m.geoRemoved(), { action: undo() });
}
