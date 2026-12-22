/** A map inside its own link. The part after `#` never reaches a server. */
import { pack, unpack } from '#lib/packed.js';
import { cleanBoard, cleanEdges, filled, type Board } from './board.js';
import type { Edges } from './measure.js';

export interface Shared {
	board: Board;
	/** The edges of what the sender saw, so that it fits every screen. */
	view: Edges | null;
}

export const encodeMap = ({ board, view }: Shared) =>
	pack({
		...board,
		view: view?.map((edge) => Number(edge.toFixed(5)))
	});

export async function decodeMap(code: string): Promise<Shared | null> {
	try {
		const raw = (await unpack(code)) as { view?: unknown };
		const board = cleanBoard(raw);
		if (!board || !filled(board)) return null;
		return { board, view: cleanEdges(raw.view) };
	} catch {
		return null;
	}
}
