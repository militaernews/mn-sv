<script lang="ts">
	/** Frequent words of a channel's collected posts, bigger where they occur more. */
	import { m } from '#lib/paraglide/messages.js';
	import { full } from '#lib/newsmix/format.js';
	import { localeState } from '#lib/locale.svelte.js';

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

	let copied = $state('');
	let timer: ReturnType<typeof setTimeout> | undefined;
	/** Copies one word, e.g. to paste it into a search. */
	async function copy(word: string) {
		try {
			await navigator.clipboard.writeText(word);
			copied = word;
			clearTimeout(timer);
			timer = setTimeout(() => (copied = ''), 1400);
		} catch {}
	}
	// Area grows with the count: the square root keeps one huge word from dwarfing the rest.
	const size = (count: number) => `${(0.85 + Math.sqrt(count / max) * 1.35).toFixed(2)}rem`;
	const fade = (count: number) => (0.55 + 0.45 * (count / max)).toFixed(2);
</script>

<section class="tg-panel p-4 sm:p-5" aria-labelledby="nm-words">
	<h2 id="nm-words" class="nm-section-title">{m.nmWordsTitle()}</h2>
	<p class="mt-1 text-xs text-base-content/60">
		{m.nmWordsText({ posts: full(posts, localeState.value) })}
	</p>
	<ul class="mt-4 flex flex-wrap items-baseline justify-center gap-x-3 gap-y-1.5">
		{#each words as row, i (row.word)}
			<li>
				<button
					type="button"
					class="word font-bold text-primary"
					class:copied={copied === row.word}
					style="--i: {i}; font-size: {size(row.count)}; opacity: {fade(row.count)}"
					title="{row.en ? `${row.word} → ` : ''}{row.en ?? row.word}: {row.count}"
					onclick={() => copy(row.word)}
				>
					{row.en ?? row.word}
				</button>
			</li>
		{/each}
	</ul>
</section>

<style>
	.word {
		max-width: 100%;
		overflow-wrap: anywhere;
		line-height: 1.2;
		cursor: pointer;
		background: none;
		border: 0;
		padding: 0;
		animation: word-in 420ms cubic-bezier(0.2, 1.4, 0.3, 1) both;
		animation-delay: calc(var(--i) * 18ms);
		transition:
			color 140ms ease,
			transform 140ms ease;
	}
	.word:hover {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.word.copied {
		color: var(--color-success);
		animation: copied-pop 320ms cubic-bezier(0.2, 1.4, 0.3, 1);
	}
	@keyframes copied-pop {
		50% {
			transform: scale(1.12);
		}
	}
	@keyframes word-in {
		from {
			opacity: 0;
			transform: scale(0.7) translateY(4px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.word,
		.word.copied {
			animation: none;
			transition: none;
		}
	}
</style>
