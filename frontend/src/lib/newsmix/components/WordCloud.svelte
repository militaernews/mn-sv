<script lang="ts">
	/** Frequent words of a channel's collected posts, bigger where they occur more. */
	import { m } from '#lib/paraglide/messages.js';

	interface Word {
		word: string;
		count: number;
		/** English translation, when one is known. */
		en?: string;
	}
	interface Props {
		words: Word[];
		/** How many posts the words were counted from. */
		posts?: number;
	}
	let { words, posts = 0 }: Props = $props();

	const max = $derived(Math.max(1, ...words.map((row) => row.count)));
	// Area grows with the count: the square root keeps one huge word from dwarfing the rest.
	const size = (count: number) => `${(0.85 + Math.sqrt(count / max) * 1.35).toFixed(2)}rem`;
	const fade = (count: number) => (0.55 + 0.45 * (count / max)).toFixed(2);
</script>

<section class="tg-panel p-4 sm:p-5" aria-labelledby="nm-words">
	<h2 id="nm-words" class="nm-section-title">{m.nmWordsTitle()}</h2>
	<p class="mt-1 text-xs text-base-content/60">{m.nmWordsText({ posts: String(posts) })}</p>
	<ul class="mt-4 flex flex-wrap items-baseline justify-center gap-x-3 gap-y-1.5">
		{#each words as row, i (row.word)}
			<li
				class="word font-bold text-primary"
				style="--i: {i}; font-size: {size(row.count)}; opacity: {fade(row.count)}"
				title="{row.en ? `${row.word} → ` : ''}{row.en ?? row.word}: {row.count}"
			>
				{row.en ?? row.word}
			</li>
		{/each}
	</ul>
</section>

<style>
	.word {
		max-width: 100%;
		overflow-wrap: anywhere;
		line-height: 1.2;
		animation: word-in 420ms cubic-bezier(0.2, 1.4, 0.3, 1) both;
		animation-delay: calc(var(--i) * 18ms);
	}
	@keyframes word-in {
		from {
			opacity: 0;
			transform: scale(0.7) translateY(4px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.word {
			animation: none;
		}
	}
</style>
