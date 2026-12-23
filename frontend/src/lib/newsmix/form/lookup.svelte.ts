/** Asks Newsmix about a channel while somebody types. Only the newest question counts, and none is
 *  asked twice. */
import type { Found } from './lookup.js';

export class Lookup {
	found = $state.raw<Found | null>(null);
	phase = $state<'idle' | 'busy' | 'failed'>('idle');
	readonly #answers = new Map<string, Found>();
	#running: AbortController | null = null;

	/** `question` as `questionFor` writes it. Resolves with the answer, or with null when there is
	 *  none or a newer question took over. */
	async ask(question: string): Promise<Found | null> {
		this.#running?.abort();
		const known = this.#answers.get(question) ?? null;
		if (known || !question) {
			this.found = known;
			this.phase = 'idle';
			return known;
		}
		const run = (this.#running = new AbortController());
		this.phase = 'busy';
		try {
			const response = await fetch(`/newsmix/api/lookup?${question}`, { signal: run.signal });
			if (!response.ok) throw new Error(String(response.status));
			const found: Found = await response.json();
			this.keep(question, found);
			if (run.signal.aborted) return null;
			this.found = found;
			this.phase = 'idle';
			return found;
		} catch {
			if (!run.signal.aborted) {
				this.found = null;
				this.phase = 'failed';
			}
			return null;
		}
	}

	/** Remembers an answer that is known without asking. */
	keep(question: string, found: Found) {
		this.#answers.set(question, found);
	}
}
